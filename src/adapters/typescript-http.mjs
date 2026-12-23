import {createRequire} from "node:module";
let _ts;
const _tsRequire=createRequire(import.meta.url);
function _loadTs(){if(!_ts)_ts=_tsRequire("typescript");return _ts;}
const ts=new Proxy({},{get(_t,p){const m=_loadTs(),v=m[p];return typeof v==="function"?v.bind(m):v;},has(_t,p){return p in _loadTs();},ownKeys(){return Reflect.ownKeys(_loadTs());},getOwnPropertyDescriptor(_t,p){return Object.getOwnPropertyDescriptor(_loadTs(),p);}});
import {interfaceFacts} from "../interfaces.mjs";

const methods=new Set(["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS","TRACE","CONNECT"]);
const text=n=>n&&ts.isStringLiteralLike(n)?n.text:null;
function propertyName(n) {
  return n&&(ts.isIdentifier(n)||ts.isStringLiteralLike(n))?n.text:null;
}
function requestMethod(args) {
  if(args.length===1)return "GET";
  const options=args[1];
  if(args.length!==2||!options||!ts.isObjectLiteralExpression(options))return null;
  let method="GET";
  for(const prop of options.properties) {
    // An unmodeled spread/computed property can override the HTTP method.
    if(ts.isShorthandPropertyAssignment(prop)&&prop.name.text!=="method")continue;
    if(!ts.isPropertyAssignment(prop)||propertyName(prop.name)===null)return null;
    if(propertyName(prop.name)==="method") {
      const value=text(prop.initializer);
      try {
        const normalized=value===null?null:new Request("http://gs-code.invalid",{method:value}).method;
        method=methods.has(normalized)?normalized:null;
      } catch {method=null;}
    }
  }
  return method;
}
function unwrap(n) {
  while(n&&(ts.isParenthesizedExpression(n)||ts.isAwaitExpression(n)))n=n.expression;
  return n;
}
function primitive(type) {
  if(type.flags&ts.TypeFlags.StringLike)return "string";
  if(type.flags&ts.TypeFlags.NumberLike)return "number";
  if(type.flags&ts.TypeFlags.BooleanLike)return "boolean";
  if(type.flags&ts.TypeFlags.Null)return "null";
  return "unknown";
}
function expectedObject(node,checker,loc) {
  const type=checker.getTypeFromTypeNode(node);
  if(!(type.flags&ts.TypeFlags.Object)||type.isUnionOrIntersection()||
     checker.getIndexInfosOfType(type).length||checker.getSignaturesOfType(type,ts.SignatureKind.Call).length||
     checker.isArrayType(type)||checker.isTupleType(type))return null;
  const fields=[];
  for(const property of checker.getPropertiesOfType(type)) {
    if(!property.declarations?.length||property.getName().startsWith("__@")||
      property.declarations.some(d=>!(ts.isPropertySignature(d)||ts.isPropertyDeclaration(d))))return null;
    const optional=!!(property.flags&ts.SymbolFlags.Optional);
    let value=checker.getTypeOfSymbolAtLocation(property,node);
    if(optional&&value.isUnion()) {
      const possible=value.types.filter(t=>!(t.flags&ts.TypeFlags.Undefined));
      if(possible.length===1)value=possible[0];
    }
    fields.push({name:property.getName(),required:!optional,type:primitive(value)});
  }
  if(!fields.length)return null;
  fields.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
  return {fields,evidence:loc(node)};
}
// Gather syntax while the lexical declaration walk already visits every
// node. Candidates contain no checker state and remain valid with reused
// resident ASTs; portable fragments regenerate them during rebinding.
export function createTypeScriptHttpSyntax(){
  return {calls:[],bindings:[],assertions:[]};
}
export function observeTypeScriptHttpSyntax(syntax,n,owner){
  if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==="fetch")
    syntax.calls.push([n,owner]);
  if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.initializer&&
    ts.isVariableDeclarationList(n.parent)&&(n.parent.flags&ts.NodeFlags.Const))
    syntax.bindings.push(n);
  if(ts.isAsExpression(n)||ts.isTypeAssertionExpression(n)){
    const json=unwrap(n.expression);
    if(json&&ts.isCallExpression(json)&&ts.isPropertyAccessExpression(json.expression)&&
      json.expression.name.text==="json")syntax.assertions.push([n,json]);
  }
}
export function buildTypeScriptHttp({syntax,loc,checker,program,flow,responsePort,stats}){
  const facts=[],calls=new Map(),bindings=new Map();
  let ports;
  const responseAt=at=>{
    if(responsePort)return responsePort(at);
    ports??=new Map(flow.ports.filter(p=>p.kind==="call-result").map(p=>
      [JSON.stringify([p.file,p.start,p.end]),p]));
    return ports.get(JSON.stringify([at.file,at.start,at.end]));
  };
  const platform=symbol=>symbol?.declarations?.length>0&&
    symbol.declarations.every(d=>program.isSourceFileDefaultLibrary(d.getSourceFile()));
  let bindingQueries=0,fetchCandidates=0,jsonCandidates=0,constCandidates=0;
  for(const index of syntax){
    fetchCandidates+=index.calls.length;jsonCandidates+=index.assertions.length;constCandidates+=index.bindings.length;
    for(const [n,owner] of index.calls){
      if(!platform(checker.getSymbolAtLocation(n.expression)))continue;
      const at=loc(n),address=text(n.arguments[0])||null,method=requestMethod(n.arguments);
      const response=responseAt(at);
      const fact={owner:response?.owner??owner,protocol:"http",role:"consume",address,method,certainty:"candidate",
        detail:"Platform fetch call; deployment, serialization and runtime behavior are not inferred",
        ...at,...(response?{responsePort:response.id}:{})};
      facts.push(fact);calls.set(n,fact);
    }
  }
  // No fetch observation means no possible response shape. In particular,
  // do not query the checker for thousands of unrelated const bindings.
  if(calls.size){
    const assertions=[],receiverNames=new Set();
    for(const index of syntax)for(const [assertion,json] of index.assertions){
      if(!platform(checker.getSymbolAtLocation(json.expression.name)))continue;
      const receiver=unwrap(json.expression.expression);
      assertions.push({assertion,receiver});
      if(receiver&&ts.isIdentifier(receiver))receiverNames.add(receiver.text);
    }
    // A binding with the same checker symbol has the same identifier
    // spelling. Retain the original compiler-file/preorder last binding
    // rule even for erroneous programs with duplicate const declarations.
    if(receiverNames.size)for(const index of syntax)for(const n of index.bindings){
      if(!receiverNames.has(n.name.text))continue;
      bindingQueries++;
      const symbol=checker.getSymbolAtLocation(n.name);
      if(symbol)bindings.set(symbol,unwrap(n.initializer));
    }
    for(const {assertion,receiver} of assertions){
      const source=receiver&&ts.isIdentifier(receiver)?
        bindings.get(checker.getSymbolAtLocation(receiver)):receiver;
      const fact=calls.get(source);
      if(!fact)continue;
      const shapes=fact.responseShapes??={schema:"gs-code/http-shapes-v1",kind:"expected",complete:true,objects:[]};
      const object=expectedObject(assertion.type,checker,loc);
      if(object)shapes.objects.push(object);
      else shapes.complete=false;
    }
  }
  if(stats)Object.assign(stats,{httpFetchCandidates:fetchCandidates,httpJsonCandidates:jsonCandidates,httpConstCandidates:constCandidates,httpBindingQueries:bindingQueries});
  return interfaceFacts(facts,[{protocol:"http",role:"consume",status:"partial"}]);
}

// Read-only migration frontend. The supported source fragment is closed over
// explicitly typed primitive parameters. Everything else remains in its host.
import ts from "typescript";
import {runInNewContext} from "node:vm";
import {digest,hashObject,assertSnapshot} from "./snapshot.mjs";
import {compileNative,runNativeProgram} from "./native-language.mjs";
import {nativeGraphSchema} from "./native-program-codec.mjs";
import {renderNativeSource} from "./native-source.mjs";
import {compileNativeModule} from "./native-codegen.mjs";

const version="typescript-exact-scalar-v1";
const tsSource=file=>/\.(?:ts|mts|cts)$/.test(file)&&!/\.d\.(?:ts|mts|cts)$/.test(file);
const declarations=new WeakMap();
function topLevelFunctions(sf){
  if(!declarations.has(sf)){
    const all=sf.statements.filter(ts.isFunctionDeclaration),names=new Map();
    for(const fn of all){
      const name=fn.name?.text;
      if(!names.has(name))names.set(name,[]);
      names.get(name).push(fn);
    }
    declarations.set(sf,{all,names});
  }
  return declarations.get(sf);
}
const binary=new Map([
  [ts.SyntaxKind.PlusToken,"+"],[ts.SyntaxKind.MinusToken,"-"],[ts.SyntaxKind.AsteriskToken,"*"],
  [ts.SyntaxKind.LessThanToken,"<"],[ts.SyntaxKind.LessThanEqualsToken,"<="],
  [ts.SyntaxKind.GreaterThanToken,">"],[ts.SyntaxKind.GreaterThanEqualsToken,">="],
  [ts.SyntaxKind.EqualsEqualsEqualsToken,"=="],[ts.SyntaxKind.ExclamationEqualsEqualsToken,"!="],
  [ts.SyntaxKind.AmpersandAmpersandToken,"&&"],[ts.SyntaxKind.BarBarToken,"||"]
]);
class Unsupported extends Error {
  constructor(code,node){super(code);this.code=code;this.node=node;}
}
const reject=(code,node)=>{throw new Unsupported(code,node);};
const typeOf=node=>node?.kind===ts.SyntaxKind.BigIntKeyword?"int":
  node?.kind===ts.SyntaxKind.BooleanKeyword?"bool":undefined;
const signatureType=node=>{const t=typeOf(node);if(!t)reject("explicit-bigint-or-boolean-required",node);return t;};
function parse(source,file){
  if(typeof source!=="string"||typeof file!=="string")throw new Error("Migration requires source text and file identity");
  if(!tsSource(file))
    throw new Error("Expected a non-declaration TypeScript source file");
  return ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
}
function location(sf,node){
  const start=node?.getStart(sf)??0,end=node?.getEnd()??0;
  const at=sf.getLineAndCharacterOfPosition(start);
  return {start,end,line:at.line+1,column:at.character+1};
}
function declarationInfo(sf,fn){
  return {name:fn.name?.text??"<anonymous>",...location(sf,fn),
    declarationHash:digest(fn.getText(sf))};
}
function lower(sf,fn){
  if(sf.parseDiagnostics.length)reject("source-parse-diagnostics",fn);
  if(!fn.name||!fn.body||fn.typeParameters?.length||fn.asteriskToken||
     fn.modifiers?.some(m=>m.kind!==ts.SyntaxKind.ExportKeyword))
    reject("unsupported-function-declaration",fn);
  if(topLevelFunctions(sf).names.get(fn.name.text).length!==1)
    reject("overloaded-or-redeclared-function",fn);
  const env=new Map(),parameters=[];
  for(const p of fn.parameters){
    if(!ts.isIdentifier(p.name)||p.name.text==="this"||p.dotDotDotToken||p.questionToken||p.initializer||p.modifiers?.length)
      reject("unsupported-parameter",p);
    const name=p.name.text,type=signatureType(p.type),native="p"+parameters.length;
    if(env.has(name))reject("duplicate-parameter",p);
    env.set(name,{native,type});parameters.push({source:name,native,type});
  }
  const resultType=signatureType(fn.type);
  let steps=0;
  const work=node=>{if(++steps>10000)reject("translation-work-budget",node);};
  const expression=(n,depth=0)=>{
    work(n);
    if(depth>100)reject("translation-depth-budget",n);
    const next=x=>expression(x,depth+1);
    if(ts.isParenthesizedExpression(n))return next(n.expression);
    if(ts.isIdentifier(n)){
      if(!env.has(n.text))reject("non-parameter-reference",n);
      return env.get(n.text).native;
    }
    if(ts.isBigIntLiteral(n)){
      try{return BigInt(n.getText(sf).slice(0,-1).replaceAll("_","")).toString();}
      catch{reject("unsupported-bigint-literal",n);}
    }
    if(n.kind===ts.SyntaxKind.TrueKeyword)return "true";
    if(n.kind===ts.SyntaxKind.FalseKeyword)return "false";
    if(ts.isPrefixUnaryExpression(n)){
      const op=n.operator===ts.SyntaxKind.MinusToken?"-":n.operator===ts.SyntaxKind.ExclamationToken?"!":undefined;
      if(!op)reject("unsupported-unary-operator",n);
      return "("+op+next(n.operand)+")";
    }
    if(ts.isBinaryExpression(n)){
      const op=binary.get(n.operatorToken.kind);
      if(!op)reject("unsupported-binary-operator",n.operatorToken);
      return "("+next(n.left)+op+next(n.right)+")";
    }
    if(ts.isConditionalExpression(n))return "("+next(n.condition)+"?"+next(n.whenTrue)+":"+next(n.whenFalse)+")";
    reject("unsupported-expression:"+ts.SyntaxKind[n.kind],n);
  };
  // A backwards continuation models only returning, effect-free statements.
  // A branch may fall through to the remaining statements. No statements,
  // even unreachable ones, are silently omitted from the accepted fragment.
  function sequence(statements,fallback,depth=0){
    if(depth>100)reject("translation-depth-budget",fn);
    let out=fallback;
    for(let i=statements.length-1;i>=0;i--){
      const n=statements[i];work(n);
      if(ts.isReturnStatement(n)){
        if(!n.expression)reject("missing-return-value",n);
        const value=expression(n.expression);
        if(i!==statements.length-1)reject("unreachable-statement",n);
        out=value;
      }else if(ts.isIfStatement(n)){
        const condition=expression(n.expression);
        const branch=s=>ts.isBlock(s)?sequence(s.statements,out,depth+1):sequence([s],out,depth+1);
        const yes=branch(n.thenStatement),no=n.elseStatement?branch(n.elseStatement):out;
        if(yes===null||no===null)reject("not-all-paths-return",n);
        if(yes.length+no.length+condition.length>100000)reject("translation-size-budget",n);
        out="("+condition+"?"+yes+":"+no+")";
      }else if(ts.isBlock(n))out=sequence(n.statements,out,depth+1);
      else reject("unsupported-statement:"+ts.SyntaxKind[n.kind],n);
    }
    return out;
  }
  const body=sequence(fn.body.statements,null);
  if(body===null)reject("not-all-paths-return",fn);
  const source="fn entry("+parameters.map(p=>p.native+":"+p.type).join(",")+") -> "+resultType+" = "+body+";";
  let program;
  try{program=compileNative(source,{schema:nativeGraphSchema});}
  catch(error){throw new Unsupported("native-type-or-expression-rejected:"+error.message,fn);}
  return {program,parameters,resultType,nativeSource:renderNativeSource(program)};
}
function preview(sf,fn,includeProgram=false){
  const declaration=declarationInfo(sf,fn);
  try{
    const lowered=lower(sf,fn);
    return {declaration,status:"candidate",parameters:lowered.parameters,resultType:lowered.resultType,
      nativeSource:lowered.nativeSource,semanticHash:lowered.program.semanticHash,
      ...(includeProgram?{program:lowered.program}:{}),
      equivalence:{status:"structural-translation",domain:"primitive bigint/boolean arguments at the declared arity",
        assumptions:["original declaration executes as TypeScript with standard ECMAScript primitive semantics",
          "callers respect declared parameter types; integration and enclosing module behavior are not verified"],
        formalProof:false,productionReady:false}};
  }catch(error){
    if(!(error instanceof Unsupported))throw error;
    return {declaration,status:"retained-host",reason:error.code,at:location(sf,error.node??fn)};
  }
}
function receipt(body){return {...body,receiptHash:hashObject(body)};}
function select(sf,name){
  const matches=topLevelFunctions(sf).names.get(name)??[];
  if(matches.length!==1)throw new Error("Expected one top-level function named "+name+"; found "+matches.length);
  return matches[0];
}
export function inspectTypeScriptMigration(source,{file="source.ts",name}={}){
  const sf=parse(source,file);
  const functions=name===undefined?topLevelFunctions(sf).all:[select(sf,name)];
  return receipt({schema:"gs-code/migration-file-v1",translator:version,typescript:ts.version,
    file,sourceHash:digest(source),functions:functions.map(fn=>preview(sf,fn))});
}
// Use the existing pinned graph and source capture, not a parallel repository index.
export function planMigration({graph,sources},{file}={}){
  assertSnapshot(graph);
  const inputs=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  const nodes=new Map(graph.nodes.filter(n=>n.kind==="FunctionDeclaration")
    .map(n=>[JSON.stringify([n.file,n.start,n.end]),n]));
  const files=[...inputs.keys()].filter(f=>file===undefined||f===file).sort();
  if(file!==undefined&&!files.length)throw new Error("Source file absent from snapshot: "+file);
  const entries=[],unavailable=[];
  for(const f of files){
    if(!tsSource(f)){
      unavailable.push({file:f,reason:"translation-provider-not-implemented"});continue;
    }
    const source=sources.get(f);
    if(typeof source!=="string"||digest(source)!==inputs.get(f)){
      unavailable.push({file:f,reason:"pinned-source-unavailable"});continue;
    }
    const inspected=inspectTypeScriptMigration(source,{file:f});
    for(const candidate of inspected.functions){
      const node=nodes.get(JSON.stringify([f,candidate.declaration.start,candidate.declaration.end]));
      const {nativeSource,...summary}=candidate;
      entries.push({file:f,sourceHash:inputs.get(f),nodeId:node?.id,...summary,
        ...(candidate.status==="candidate"&&!node?{status:"retained-host",reason:"declaration-not-in-pinned-graph"}:{})});
    }
  }
  const counts={files:files.length,unavailableFiles:unavailable.length,
    candidates:entries.filter(e=>e.status==="candidate").length,
    retainedHost:entries.filter(e=>e.status!=="candidate").length};
  return receipt({schema:"gs-code/migration-plan-v1",translator:version,typescript:ts.version,
    snapshot:graph.snapshotHash,scope:"top-level TypeScript function declarations; other forms remain in the host",counts,entries,unavailable});
}
// Select the exact declaration identified by the existing semantic index.
// The caller must supply the captured text, never reread a mutable source file.
export function previewPinnedMigration({node,source,sourceHash,snapshot},{cases}={}){
  if(node?.kind!=="FunctionDeclaration"||!tsSource(node.file))
    throw new Error("Migration currently supports top-level TypeScript functions");
  if(typeof source!=="string"||digest(source)!==sourceHash)
    throw new Error("Pinned migration source hash mismatch");
  const sf=parse(source,node.file);
  const fn=topLevelFunctions(sf).all.find(f=>f.getStart(sf)===node.start&&f.getEnd()===node.end);
  if(!fn)throw new Error("Not a top-level function in pinned source");
  const candidate=preview(sf,fn,cases!==undefined);
  const bind=e=>receipt({schema:"gs-code/pinned-migration-v1",snapshot,nodeId:node.id,file:node.file,sourceHash,
    evidence:e});
  if(cases===undefined||candidate.status!=="candidate")return bind(candidate);
  return verifyAcceptedMigration(sf,fn,candidate,cases).then(bind);
}
// This is an independent runtime comparison: transpile the actual accepted
// original declaration (not the GS expression), execute in a fresh realm, and
// compare to both canonical interpretation and optimized generated JS.
// Nothing outside the strictly closed fragment is executed.
export async function verifyTypeScriptMigration(source,{file="source.ts",name,cases}={}){
  const sf=parse(source,file),fn=select(sf,name),candidate=preview(sf,fn,true);
  return verifyAcceptedMigration(sf,fn,candidate,cases);
}
async function verifyAcceptedMigration(sf,fn,candidate,cases){
  const file=sf.fileName,source=sf.text;
  if(candidate.status!=="candidate")return receipt({schema:"gs-code/migration-verification-v1",
    translator:version,typescript:ts.version,file,sourceHash:digest(source),...candidate});
  if(!Array.isArray(cases)||!cases.length)throw new Error("Expected nonempty independent test cases");
  const {program,parameters}=candidate;
  const declaration=ts.factory.updateFunctionDeclaration(fn,undefined,fn.asteriskToken,
    ts.factory.createIdentifier("migrationOriginal"),fn.typeParameters,fn.parameters,fn.type,fn.body);
  const standalone=ts.createPrinter().printNode(ts.EmitHint.Unspecified,declaration,sf);
  const js=ts.transpileModule(standalone,{compilerOptions:{target:ts.ScriptTarget.ES2022,
    module:ts.ModuleKind.None,alwaysStrict:true},reportDiagnostics:true});
  if(js.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw new Error("Original declaration transpilation failed");
  const original=runInNewContext(js.outputText+"\nmigrationOriginal",Object.create(null),
    {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
  const generated=compileNativeModule(program).source;
  // Adapt only the generated module envelope to CommonJS so repeated
  // verifications in a long-lived agent do not accumulate ESM modules in
  // the process-wide import cache. Execute the compiler's actual JS body.
  const executable=ts.transpileModule(generated,{fileName:"generated.js",
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,allowJs:true},reportDiagnostics:true});
  if(executable.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw new Error("Generated module transpilation failed");
  const exports=Object.create(null);
  const emitted=runInNewContext(executable.outputText+"\nexports.nativeFunctions.entry",{exports},
    {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
  const encode=x=>typeof x==="bigint"?x.toString():x;
  function argument(x,p){
    if(p.type==="bool"&&typeof x==="boolean")return x;
    if(p.type==="int"&&typeof x==="string"&&/^-?(?:0|[1-9][0-9]*)$/.test(x))return BigInt(x);
    throw new Error("Case arguments must be booleans or exact decimal strings for bigint");
  }
  const observations=[];
  for(const input of cases){
    if(!Array.isArray(input)||input.length!==parameters.length)throw new Error("Case arity differs from declaration");
    const args=input.map((x,i)=>argument(x,parameters[i]));
    const expected=original(...args),interpreted=runNativeProgram(program,"entry",
      Object.fromEntries(parameters.map((p,i)=>[p.native,args[i]]))),compiled=emitted(...args);
    observations.push({input:args.map(encode),original:encode(expected),interpreted:encode(interpreted),
      compiled:encode(compiled),passed:expected===interpreted&&expected===compiled});
  }
  return receipt({schema:"gs-code/migration-verification-v1",translator:version,typescript:ts.version,
    file,sourceHash:digest(source),declaration:candidate.declaration,semanticHash:program.semanticHash,
    generatedHash:digest(generated),casesHash:hashObject(cases),status:observations.every(o=>o.passed)?"passed":"failed",
    assurance:"sampled differential execution; not a universal equivalence proof or integration approval",
    caseCount:observations.length,observations});
}

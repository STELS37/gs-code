// Read-only migration orchestration over the shared compiler and captured
// source graph. Language-specific lexical and expression semantics live in
// the adapter; canonical validation, interpretation and emission are shared.
import ts from "typescript";
import {runInNewContext} from "node:vm";
import {digest,hashObject,assertSnapshot} from "./snapshot.mjs";
import {runNativeProgram} from "./native-language.mjs";
import {renderNativeSource} from "./native-source.mjs";
import {compileNativeModule} from "./native-codegen.mjs";
import {nativeComputationIndex} from "./native-computation.mjs";
import {proveTypeScriptSourceReference} from "./adapters/typescript-migration-proof.mjs";
import {typescriptMigrationVersion as version,isMigrationTypeScriptFile as tsSource,
  UnsupportedTypeScriptMigration,migrationLocation as location,migrationDeclaration as declarationInfo,
  parseTypeScriptMigration as parse,typeScriptMigrationFunctions as topLevelFunctions,
  lowerTypeScriptClosure,renderTypeScriptClosure} from "./adapters/typescript-migration.mjs";

function preview(sf,fn,{includeProgram=false,projection=true}={}){
  const declaration=declarationInfo(sf,fn);
  try{
    const lowered=lowerTypeScriptClosure(sf,fn);
    const computation=nativeComputationIndex(lowered.program).get("entry");
    return {declaration,status:"candidate",parameters:lowered.parameters,resultType:lowered.resultType,
      ...(projection?{nativeSource:renderNativeSource(lowered.program)}:{}),
      semanticHash:lowered.program.semanticHash,
      ...(computation?{computationHash:computation.key}:{}),
      sourceDependencies:lowered.sourceDependencies,closureHash:lowered.closureHash,
      ...(includeProgram?{program:lowered.program,declarations:lowered.declarations}:{}),
      equivalence:{status:"structural-translation",domain:"primitive bigint/boolean/string arguments at the declared arity",
        assumptions:["standard ECMAScript primitive and lexical module semantics; referenced declarations have completed initialization",
          "callers respect declared parameter types; host integration, resource exhaustion and enclosing module behavior are not verified"],
        formalProof:false,productionReady:false}};
  }catch(error){
    if(!(error instanceof UnsupportedTypeScriptMigration))throw error;
    return {declaration,status:"retained-host",reason:error.code,at:location(sf,error.node??fn)};
  }
}
function receipt(body){return {...body,receiptHash:hashObject(body)};}
function select(sf,name){
  const matches=topLevelFunctions(sf).names.get(name)??[];
  if(matches.length!==1)throw new Error("Expected one top-level function named "+name+"; found "+matches.length);
  return matches[0];
}
export function inspectTypeScriptMigration(source,{file="source.ts",name,projection=true}={}){
  const sf=parse(source,file);
  const functions=name===undefined?topLevelFunctions(sf).all:[select(sf,name)];
  return receipt({schema:"gs-code/migration-file-v1",translator:version,typescript:ts.version,
    file,sourceHash:digest(source),functions:functions.map(fn=>preview(sf,fn,{projection}))});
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
    const inspected=inspectTypeScriptMigration(source,{file:f,projection:false});
    for(const candidate of inspected.functions){
      const node=nodes.get(JSON.stringify([f,candidate.declaration.start,candidate.declaration.end]));
      const {nativeSource,...summary}=candidate;
      entries.push({file:f,sourceHash:inputs.get(f),nodeId:node?.id,...summary,
        ...(candidate.status==="candidate"&&!node?{status:"retained-host",reason:"declaration-not-in-pinned-graph"}:{})});
    }
  }
  const candidates=entries.filter(e=>e.status==="candidate"),gaps=new Map(),computations=new Set();
  for(const e of entries){
    if(e.status==="candidate")computations.add(e.computationHash??e.semanticHash);
    else{
      const reason=e.reason?.split(":")[0]??"unspecified";
      gaps.set(reason,(gaps.get(reason)??0)+1);
    }
  }
  const counts={files:files.length,unavailableFiles:unavailable.length,
    candidates:candidates.length,retainedHost:entries.length-candidates.length,
    withSourceDependencies:candidates.filter(e=>e.sourceDependencies.length).length,
    uniqueComputations:computations.size,sharedComputations:candidates.length-computations.size};
  const capabilityGaps=[...gaps].map(([reason,count])=>({reason,count}))
    .sort((a,b)=>b.count-a.count||(a.reason<b.reason?-1:a.reason>b.reason?1:0));
  return receipt({schema:"gs-code/migration-plan-v1",translator:version,typescript:ts.version,
    snapshot:graph.snapshotHash,scope:"top-level TypeScript function declarations and same-file exact dependency closures",counts,capabilityGaps,entries,unavailable});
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
  const candidate=preview(sf,fn,{includeProgram:cases!==undefined});
  const bind=e=>receipt({schema:"gs-code/pinned-migration-v1",snapshot,nodeId:node.id,file:node.file,sourceHash,
    evidence:e});
  if(cases===undefined||candidate.status!=="candidate")return bind(candidate);
  return verifyAcceptedMigration(sf,fn,candidate,cases).then(bind);
}
// This is an independent runtime comparison: transpile the actual accepted
// original declaration (not the GS expression), execute in a fresh realm, and
// compare to both canonical interpretation and optimized generated JS.
// Nothing outside the strictly closed fragment is executed.
export async function verifyTypeScriptMigration(source,{file="source.ts",name,cases,verifier}={}){
  const sf=parse(source,file),fn=select(sf,name),candidate=preview(sf,fn,{includeProgram:true});
  return verifyAcceptedMigration(sf,fn,candidate,cases,{verifier});
}
async function verifyAcceptedMigration(sf,fn,candidate,cases,{verifier}={}){
  const file=sf.fileName,source=sf.text;
  if(candidate.status!=="candidate")return receipt({schema:"gs-code/migration-verification-v1",
    translator:version,typescript:ts.version,file,sourceHash:digest(source),...candidate});
  if(!Array.isArray(cases)||!cases.length)throw new Error("Expected nonempty independent test cases");
  const {program,parameters,declarations}=candidate;
  const closure=renderTypeScriptClosure(sf,fn,declarations);
  const js=ts.transpileModule(closure.source,{compilerOptions:{target:ts.ScriptTarget.ES2022,
    module:ts.ModuleKind.None,alwaysStrict:true},reportDiagnostics:true});
  if(js.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw new Error("Original closure transpilation failed");
  const original=runInNewContext("(()=>{\n"+js.outputText+"\nreturn ("+closure.entry+");\n})()",Object.create(null),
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
    if(p.type==="bool"&&typeof x==="boolean"||p.type==="text"&&typeof x==="string")return x;
    if(p.type==="int"&&typeof x==="string"&&/^-?(?:0|[1-9][0-9]*)$/.test(x))return BigInt(x);
    throw new Error("Case arguments must match declared booleans, text strings or exact decimal strings for bigint");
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
  const sourceProof=await proveTypeScriptSourceReference({source:closure.source,entryName:fn.name.text,parameterTypes:parameters.map(p=>p.type)},program,{verifier});
  const differentialStatus=observations.every(o=>o.passed)?"passed":"failed";
  return receipt({schema:"gs-code/migration-verification-v1",translator:version,typescript:ts.version,
    file,sourceHash:digest(source),declaration:candidate.declaration,semanticHash:program.semanticHash,
    computationHash:candidate.computationHash,sourceDependencies:candidate.sourceDependencies,closureHash:candidate.closureHash,
    generatedHash:digest(generated),casesHash:hashObject(cases),sourceProof,differentialStatus,
    status:differentialStatus==="failed"||sourceProof.status==="failed"?"failed":"passed",
    assurance:"Independent symbolic source model and differential execution of the lexical closure; enclosing module and host integration are not established",
    caseCount:observations.length,observations});
}

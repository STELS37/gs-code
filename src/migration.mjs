// Read-only migration orchestration over the shared compiler and captured
// source graph. Language-specific lexical and expression semantics live in
// the adapter; canonical validation, interpretation and emission are shared.
import {inspectPythonMigration,previewPythonMigration,isMigrationPythonFile,pythonMigrationVersion} from "./adapters/python-migration.mjs";
import {compileMigratedToLinuxElf} from "./migration-native-elf.mjs";
export {inspectPythonMigration,previewPythonMigration,compileMigratedToLinuxElf};
import {runInNewContext} from "node:vm";
import {digest,hashObject,assertSnapshot} from "./snapshot.mjs";
import {runNativeProgram} from "./native-language.mjs";
import {nativeEqual} from "./native-values.mjs";
import {renderNativeSource} from "./native-source.mjs";
import {compileNativeModule} from "./native-codegen.mjs";
import {nativeComputationIndex} from "./native-computation.mjs";
import {proveTypeScriptSourceReference} from "./adapters/typescript-migration-proof.mjs";
import {typescriptMigrationVersion as version,typeScriptVersion,isMigrationTypeScriptFile as tsSource,
  UnsupportedTypeScriptMigration,migrationLocation as location,migrationDeclaration as declarationInfo,
  parseTypeScriptMigration as parse,typeScriptMigrationFunctions as topLevelFunctions,
  lowerTypeScriptClosure,renderTypeScriptClosure,transpileTypeScriptClosure,
  createTypeScriptMigrationWorkspace,migrationFileName} from "./adapters/typescript-migration.mjs";

function preview(sf,fn,{includeProgram=false,projection=true}={}){
  const declaration=declarationInfo(sf,fn);
  try{
    const lowered=lowerTypeScriptClosure(sf,fn);
    const computation=nativeComputationIndex(lowered.program).get("entry");
    return {declaration,status:"candidate",parameters:lowered.parameters,resultType:lowered.resultType,
      ...(lowered.inputParameters?{inputParameters:lowered.inputParameters,
        inputLayoutHash:hashObject(lowered.inputParameters)}:{}),
      ...(projection?{nativeSource:renderNativeSource(lowered.program)}:{}),
      semanticHash:lowered.program.semanticHash,
      ...(computation?{computationHash:computation.key}:{}),
      sourceDependencies:lowered.sourceDependencies,closureHash:lowered.closureHash,
      ...(lowered.sourceFiles?{sourceFiles:lowered.sourceFiles}:{}),
      ...(includeProgram?{program:lowered.program,declarations:lowered.declarations}:{}),
      equivalence:{status:"structural-translation",domain:lowered.inputParameters?"plain data records, scalar and dense collection arguments under the published field projection":
          "primitive bigint/boolean/string and dense bigint collection arguments at the declared arity",
        assumptions:["standard ECMAScript primitive and lexical module semantics; referenced declarations have completed initialization",
          "callers respect declared parameter types; host integration, resource exhaustion and enclosing module behavior are not verified",
          ...(lowered.inputParameters?["record fields are initialized own data properties of immutable plain records; getters, proxies, object identity and effects are outside the projection model"]:[]),
          ...(lowered.parameters.some(p=>p.type==="ints")||lowered.resultType==="ints"?
            ["collections are dense immutable arrays of bigint with standard ECMAScript iteration; custom iterators and reference identity are outside the value model"]:[])],
        formalProof:false,productionReady:false}};
  }catch(error){
    if(!(error instanceof UnsupportedTypeScriptMigration))throw error;
    const at=error.node??fn,owner=at.getSourceFile();
    return {declaration,status:"retained-host",reason:error.code,at:{
      ...location(owner,at),...(owner!==sf?{file:migrationFileName(owner)}:{})}};
  }
}
function receipt(body){return {...body,receiptHash:hashObject(body)};}
function select(sf,name){
  const matches=topLevelFunctions(sf).names.get(name)??[];
  if(matches.length!==1)throw new Error("Expected one top-level function named "+name+"; found "+matches.length);
  return matches[0];
}
function inspectSourceFile(sf,{name,projection=true}={}){
  const functions=name===undefined?topLevelFunctions(sf).all:[select(sf,name)];
  return functions.map(fn=>preview(sf,fn,{projection}));
}
export function inspectTypeScriptMigration(source,{file="source.ts",name,projection=true}={}){
  const sf=parse(source,file);
  return receipt({schema:"gs-code/migration-file-v1",translator:version,typescript:typeScriptVersion,
    file,sourceHash:digest(source),functions:inspectSourceFile(sf,{name,projection})});
}
// Use the existing pinned graph and source capture, not a parallel repository index.
export function createMigrationWorkspace({graph,sources}){
  assertSnapshot(graph);
  const inputs=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  const captured=new Map(),pythonSources=new Map();
  for(const [file,source] of sources){
    if(typeof source!=="string"||inputs.get(file)!==digest(source))continue;
    if(tsSource(file))captured.set(file,source);
    else if(isMigrationPythonFile(file))pythonSources.set(file,source);
  }
  const fileNodes=new Map(graph.nodes.filter(n=>n.kind==="SourceFile"&&captured.has(n.file))
    .map(n=>[n.id,n.file]));
  const resolutions=[];
  for(const e of graph.edges){
    if(e.kind!=="imports"||e.certainty!=="static-observation"||!fileNodes.has(e.from)||!fileNodes.has(e.to))continue;
    const from=fileNodes.get(e.from),to=fileNodes.get(e.to);
    for(const at of e.evidence)if(at.file===from)resolutions.push({from,to,start:at.start,end:at.end});
  }
  const workspace=createTypeScriptMigrationWorkspace(captured,{resolutions});
  return {snapshot:graph.snapshotHash,workspace,pythonSources};
}
export function planMigration({graph,sources},{file,migrationWorkspace}={}){
  const captured=migrationWorkspace??createMigrationWorkspace({graph,sources});
  if(captured.snapshot!==graph.snapshotHash)throw new Error("Migration workspace snapshot mismatch");
  const inputs=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  const nodes=new Map(graph.nodes.filter(n=>["FunctionDeclaration","FunctionDef","AsyncFunctionDef"].includes(n.kind))
    .map(n=>[JSON.stringify([n.file,n.start,n.end]),n]));
  const files=[...inputs.keys()].filter(f=>file===undefined||f===file).sort();
  if(file!==undefined&&!files.length)throw new Error("Source file absent from snapshot: "+file);
  const entries=[],unavailable=[];
  for(const f of files){
    if(!tsSource(f)&&!isMigrationPythonFile(f)){
      unavailable.push({file:f,reason:"translation-provider-not-implemented"});continue;
    }
    const source=sources.get(f);
    if(typeof source!=="string"||digest(source)!==inputs.get(f)){
      unavailable.push({file:f,reason:"pinned-source-unavailable"});continue;
    }
    let candidates;
    if(isMigrationPythonFile(f)){
      if(captured.pythonSources?.get(f)!==source)throw new Error("Captured Python migration source mismatch: "+f);
      const report=inspectPythonMigration(source,{file:f,projection:false});
      if(report.diagnostic){unavailable.push({file:f,reason:report.diagnostic.reason});continue;}
      candidates=report.functions;
    }else{
      const sf=captured.workspace.files.get(f);
      if(!sf||sf.text!==source)throw new Error("Captured migration source mismatch: "+f);
      candidates=inspectSourceFile(sf,{projection:false});
    }
    for(const candidate of candidates){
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
    withCrossModuleDependencies:candidates.filter(e=>e.sourceFiles?.length>1).length,
    withRecordInputs:candidates.filter(e=>e.inputParameters?.some(p=>p.type==="record")).length,
    withCollectionValues:candidates.filter(e=>e.resultType==="ints"||e.parameters.some(p=>p.type==="ints")).length,
    uniqueComputations:computations.size,sharedComputations:candidates.length-computations.size};
  const capabilityGaps=[...gaps].map(([reason,count])=>({reason,count}))
    .sort((a,b)=>b.count-a.count||(a.reason<b.reason?-1:a.reason>b.reason?1:0));
  return receipt({schema:"gs-code/migration-plan-v1",translator:version,typescript:typeScriptVersion,
    ...(files.some(isMigrationPythonFile)?{pythonTranslator:pythonMigrationVersion}:{}),
    snapshot:graph.snapshotHash,scope:files.some(isMigrationPythonFile)?"top-level Python/TypeScript function declarations and pinned exact dependency closures":"top-level TypeScript function declarations and pinned exact dependency closures",counts,capabilityGaps,entries,unavailable});
}
// Select the exact declaration identified by the existing semantic index.
// The caller must supply the captured text, never reread a mutable source file.
export function previewPinnedMigration({node,source,sourceHash,snapshot,migrationWorkspace},{cases}={}){
  const python=isMigrationPythonFile(node?.file);
  if(!(python?["FunctionDef","AsyncFunctionDef"].includes(node?.kind):node?.kind==="FunctionDeclaration"&&tsSource(node.file)))
    throw new Error("Migration currently supports top-level TypeScript and Python functions");
  if(typeof source!=="string"||digest(source)!==sourceHash)
    throw new Error("Pinned migration source hash mismatch");
  if(migrationWorkspace&&migrationWorkspace.snapshot!==snapshot)
    throw new Error("Migration workspace snapshot mismatch");
  if(python){
    if(migrationWorkspace&&migrationWorkspace.pythonSources?.get(node.file)!==source)
      throw new Error("Pinned Python migration workspace source mismatch");
    const evidence=previewPythonMigration(source,{file:node.file,span:{start:node.start,end:node.end},cases});
    return receipt({schema:"gs-code/pinned-migration-v1",snapshot,nodeId:node.id,file:node.file,sourceHash,evidence});
  }
  const sf=migrationWorkspace?migrationWorkspace.workspace.files.get(node.file):parse(source,node.file);
  if(!sf||sf.text!==source)throw new Error("Pinned migration workspace source mismatch");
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
  const file=migrationFileName(sf),source=sf.text;
  if(candidate.status!=="candidate")return receipt({schema:"gs-code/migration-verification-v1",
    translator:version,typescript:typeScriptVersion,file,sourceHash:digest(source),...candidate});
  if(!Array.isArray(cases)||!cases.length)throw new Error("Expected nonempty independent test cases");
  const {program,parameters,declarations,inputParameters}=candidate;
  const closure=renderTypeScriptClosure(sf,fn,declarations);
  const jsOutput=transpileTypeScriptClosure(closure.source,"Original closure transpilation failed");
  const original=runInNewContext("(()=>{\n"+jsOutput+"\nreturn ("+closure.entry+");\n})()",Object.create(null),
    {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
  const generated=compileNativeModule(program).source;
  // Adapt only the generated module envelope to CommonJS so repeated
  // verifications in a long-lived agent do not accumulate ESM modules in
  // the process-wide import cache. Execute the compiler's actual JS body.
  const executableSource=generated
    .replace(/^export const /gm,"const ")
    .replace(/^export class /gm,"class ")
    +"\nexports.nativeFunctions=nativeFunctions;\nexports.nativeFunctions.entry";
  const exports=Object.create(null);
  const emitted=runInNewContext(executableSource,{exports},
    {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
  const encode=x=>typeof x==="bigint"?x.toString():Array.isArray(x)?Array.from(x,encode):x;
  function argument(x,p){
    if(p.type==="bool"&&typeof x==="boolean"||p.type==="text"&&typeof x==="string")return x;
    if(p.type==="int"&&typeof x==="string"&&/^-?(?:0|[1-9][0-9]*)$/.test(x))return BigInt(x);
    if(p.type==="ints"&&Array.isArray(x)){
      const values=[];
      for(let i=0;i<x.length;i++){
        const d=Object.getOwnPropertyDescriptor(x,String(i));
        if(!d||!Object.hasOwn(d,"value"))throw new Error("Case collection must be dense own data");
        values.push(argument(d.value,{type:"int"}));
      }
      return Object.freeze(values);
    }
    throw new Error("Case arguments must match declared booleans, text strings, exact decimal strings for bigint or dense bigint arrays");
  }
  const record=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&
    [null,Object.prototype].includes(Object.getPrototypeOf(x));
  function dataField(x,key){
    if(!record(x))throw new Error("Case record path must contain plain data records");
    const d=Object.getOwnPropertyDescriptor(x,key);
    if(!d||!Object.hasOwn(d,"value"))throw new Error("Missing own data field: "+key);
    return d.value;
  }
  function projectedArguments(input){
    if(!Array.isArray(input)||input.length!==(inputParameters??parameters).length)
      throw new Error("Case arity differs from declaration");
    if(!inputParameters){
      const args=input.map((x,i)=>argument(x,parameters[i]));
      return {args,flat:args};
    }
    const slots=new Map();
    const args=inputParameters.map((p,i)=>{
      const value=input[i];
      if(p.type!=="record"){
        const x=argument(value,p);slots.set(p.fields[0].native,x);return x;
      }
      if(!record(value))throw new Error("Case argument must be a plain data record");
      // Reconstruct the exact demanded record, never reading getters or
      // copying irrelevant data. Null prototypes make every field a data
      // property, including names such as "__proto__".
      const original=Object.create(null);
      const ensure=(path,leafType)=>{
        let from=value,to=original;
        for(let j=0;j<path.length;j++){
          const key=path[j],last=j===path.length-1;
          from=dataField(from,key);
          if(last&&leafType){
            const x=argument(from,{type:leafType});
            to[key]=x;return x;
          }
          if(!record(from))throw new Error("Case record path must contain plain data records: "+key);
          if(!Object.hasOwn(to,key))to[key]=Object.create(null);
          to=to[key];
        }
        return to;
      };
      for(const path of p.records)ensure(path);
      for(const f of p.fields)slots.set(f.native,ensure(f.path,f.type));
      return original;
    });
    return {args,flat:parameters.map(p=>slots.get(p.native))};
  }
  const encodeArgument=x=>record(x)?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,encodeArgument(v)])):encode(x);
  const observations=[];
  for(const input of cases){
    const {args,flat}=projectedArguments(input);
    const expected=original(...args),interpreted=runNativeProgram(program,"entry",
      Object.fromEntries(parameters.map((p,i)=>[p.native,flat[i]]))),compiled=emitted(...flat);
    observations.push({input:args.map(encodeArgument),original:encode(expected),interpreted:encode(interpreted),
      compiled:encode(compiled),passed:nativeEqual(expected,interpreted)&&nativeEqual(expected,compiled)});
  }
  const sourceProof=await proveTypeScriptSourceReference({source:closure.source,entryName:closure.entry,
    parameterTypes:parameters.map(p=>p.type),inputParameters},program,{verifier});
  const differentialStatus=observations.every(o=>o.passed)?"passed":"failed";
  return receipt({schema:"gs-code/migration-verification-v1",translator:version,typescript:typeScriptVersion,
    file,sourceHash:digest(source),declaration:candidate.declaration,semanticHash:program.semanticHash,
    ...(inputParameters?{inputParameters,inputLayoutHash:candidate.inputLayoutHash}:{}),
    computationHash:candidate.computationHash,sourceDependencies:candidate.sourceDependencies,closureHash:candidate.closureHash,
    ...(candidate.sourceFiles?{sourceFiles:candidate.sourceFiles}:{}),
    generatedHash:digest(generated),
    casesHash:hashObject(inputParameters||parameters.some(p=>p.type==="ints")?observations.map(o=>o.input):cases),
    ...(inputParameters||parameters.some(p=>p.type==="ints")?{caseHashScope:"executed projected inputs"}:{}),sourceProof,differentialStatus,
    status:differentialStatus==="failed"||sourceProof.status==="failed"?"failed":"passed",
    assurance:"Independent symbolic source model and differential execution of the lexical closure; enclosing module and host integration are not established",
    caseCount:observations.length,observations});
}

// Python's transitional AST frontend supplies original source facts; GS
// owns the canonical program, identity, execution and generated output.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {runInNewContext} from "node:vm";
import {digest,hashObject} from "../snapshot.mjs";
import {compileNative,runNativeProgram} from "../native-language.mjs";
import {renderNativeSource} from "../native-source.mjs";
import {nativeComputationIndex} from "../native-computation.mjs";
import {compileNativeModule} from "../native-codegen.mjs";

export const pythonMigrationVersion="python-closed-scalar-v2";
export const isMigrationPythonFile=file=>typeof file==="string"&&file.endsWith(".py");
const receipt=body=>({...body,receiptHash:hashObject(body)});
const invoke=(source,file,selection={})=>{
  if(typeof source!=="string"||!isMigrationPythonFile(file))throw new Error("Expected Python source text and .py path");
  const result=spawnSync("python3",["-I","-B",fileURLToPath(new URL("./python_migration.py",import.meta.url))],
    {input:JSON.stringify({source,file,...selection}),encoding:"utf8",maxBuffer:64*1024*1024,timeout:30000});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error("Python migration frontend: "+result.stderr.trim());
  return JSON.parse(result.stdout);
};
function canonical(raw,source,file,{projection=true,allowPureBuiltins=false,extractPreconditions=false,inferTypes=false}={}){
  const {observations,nativeSource,...facts}=raw;
  if(raw.status!=="candidate")return {candidate:facts};
  let program;
  try{program=compileNative(nativeSource);}
  catch(error){return {candidate:{declaration:raw.declaration,status:"retained-host",
    reason:"native-type-or-expression-rejected:"+error.message,at:raw.declaration}};}
  const computation=nativeComputationIndex(program).get("entry");
  const assumptions=["Declared annotations describe actual builtin values, original closed helper bindings are stable; module initialization, dynamic dispatch and surrounding effects are not established",
    ...(allowPureBuiltins?["Pure Python builtins min, max, and abs are unshadowed"]:[]),
    ...(extractPreconditions&&raw.extractedPreconditions?["Leading assert statements specify the admitted precondition domain"]:[]),
    ...(inferTypes&&raw.inferredSignature?["Unannotated parameter/return types were deterministically inferred from exact AST operations or contract hints"]:[])];
  return {program,observations,candidate:{...facts,translator:pythonMigrationVersion,
    ...(projection?{nativeSource:renderNativeSource(program)}:{}),
    semanticHash:program.semanticHash,...(computation?{computationHash:computation.key}:{}),
    sourceFiles:[{file,sourceHash:digest(source)}],
    closureHash:hashObject([file,digest(source),raw.declaration,raw.sourceDependencies]),
    equivalence:{status:"structural-translation",domain:"exact Python int, bool, and str values at declared arity",
      assumptions,formalProof:false,productionReady:false}}};
}
export function inspectPythonMigration(source,{file="source.py",name,projection=true,allowPureBuiltins=false,extractPreconditions=false,inferTypes=false,typeHints}={}){
  const raw=invoke(source,file,{...(name===undefined?{}:{name}),...(allowPureBuiltins?{allowPureBuiltins:true}:{}),...(extractPreconditions?{extractPreconditions:true}:{}),...(inferTypes?{inferTypes:true}:{}),...(typeHints?{typeHints}:{})});
  return receipt({schema:"gs-code/migration-file-v1",translator:pythonMigrationVersion,file,sourceHash:digest(source),
    ...(raw.diagnostic?{diagnostic:raw.diagnostic}:{}),
    functions:raw.functions.map(f=>canonical(f,source,file,{projection,allowPureBuiltins,extractPreconditions,inferTypes}).candidate)});
}
export function lowerPythonMigration(source,{file="source.py",name,span,cases,allowPureBuiltins=false,extractPreconditions=false,inferTypes=false,typeHints}={}){
  const selection={...(name===undefined?{}:{name}),...(span===undefined?{}:{span}),...(cases===undefined?{}:{cases}),
    ...(allowPureBuiltins?{allowPureBuiltins:true}:{}),...(extractPreconditions?{extractPreconditions:true}:{}),...(inferTypes?{inferTypes:true}:{}),...(typeHints?{typeHints}:{})};
  const raw=invoke(source,file,selection);
  if(raw.functions.length!==1)throw new Error("Expected one top-level Python declaration");
  return canonical(raw.functions[0],source,file,{allowPureBuiltins,extractPreconditions,inferTypes});
}
export function previewPythonMigration(source,{file="source.py",name,span,cases,allowPureBuiltins=false,extractPreconditions=false,inferTypes=false,typeHints}={}){
  const {candidate,program,observations}=lowerPythonMigration(source,{file,name,span,cases,allowPureBuiltins,extractPreconditions,inferTypes,typeHints});
  if(cases===undefined)return candidate;
  const base={schema:"gs-code/migration-verification-v1",translator:pythonMigrationVersion,file,sourceHash:digest(source)};
  if(candidate.status!=="candidate")return receipt({...base,...candidate});
  const generated=compileNativeModule(program).source;
  const executableSource=generated
    .replace(/^export const /gm,"const ")
    .replace(/^export class /gm,"class ")
    +"\nexports.nativeFunctions=nativeFunctions;\nexports.nativeFunctions.entry";
  const exports=Object.create(null);
  const emitted=runInNewContext(executableSource,{exports},
    {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
  const encode=x=>typeof x==="bigint"?x.toString():x;
  const checked=observations.map(({input,original})=>{
    const args=input.map((x,i)=>candidate.parameters[i].type==="int"?BigInt(x):x);
    const interpreted=encode(runNativeProgram(program,"entry",Object.fromEntries(candidate.parameters.map((p,i)=>[p.native,args[i]]))));
    const compiled=encode(emitted(...args));
    return {input,original,interpreted,compiled,passed:original===interpreted&&original===compiled};
  });
  const status=checked.every(o=>o.passed)?"passed":"failed";
  return receipt({...base,declaration:candidate.declaration,semanticHash:program.semanticHash,
    computationHash:candidate.computationHash,sourceDependencies:candidate.sourceDependencies,sourceFiles:candidate.sourceFiles,
    closureHash:candidate.closureHash,generatedHash:digest(generated),casesHash:hashObject(cases),
    sourceProof:{status:"not-attempted",reason:"independent symbolic Python frontend not implemented"},
    differentialStatus:status,status,assurance:"Independent execution of original closed Python declarations, GS interpretation and generated output; not a proof of the enclosing application",
    caseCount:checked.length,observations:checked});
}

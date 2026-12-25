#!/usr/bin/env node
// Build/verification transport only. Authentication algorithms live in GS.
import {writeFileSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {pathToFileURL} from "node:url";
import {tmpdir} from "node:os";
import {createHash} from "node:crypto";
import {compileNativeRecordBuffer} from "../../src/native-record-buffer.mjs";
import {compileNative} from "../../src/native-language.mjs";
import {selfhostSourcePaths,readSelfhostSource} from "../../src/selfhost/modules.mjs";
import {scramModule,postgresScramModule,nativeScramExampleModule} from "../../src/stdlib/authentication-modules.mjs";
import {compileNativeLinuxExecutable} from "../../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../../src/native-machine-linux-verify.mjs";

export const scramSources=Object.freeze(selfhostSourcePaths(scramModule).map(path=>"src/"+path));
export const postgresScramSources=Object.freeze(selfhostSourcePaths(postgresScramModule).map(path=>"src/"+path));
const word=[0,4294967295];
export const scramDomains=Object.freeze({
  pbkdf2_sha256:{passwordBytes:word,saltBytes:[0,4294967227],iterations:[1,4294967295],length:[1,4294967295]},
  scram_begin:{userBytes:word,nonceBytes:word,typeBytes:word,channelBytes:word,flag:[0,2]},
  scram_continue:{passwordBytes:word,n:word,maxIterations:[1,4294967295]},
  scram_finish:{n:word},
  scram_continue_range:{passwordBytes:word,base:word,n:word,maxIterations:[1,4294967295]},
  scram_finish_range:{base:word,n:word},
  pg_scram_step:{n:[0,2147483647],userBytes:word,nonceBytes:word,typeBytes:word,channelBytes:word,passwordBytes:word,
    maxIterations:[1,4294967295],bindingMode:[0,2]},
  pg_scram_step_range:{base:word,n:[0,2147483647],userBytes:word,nonceBytes:word,typeBytes:word,channelBytes:word,passwordBytes:word,
    maxIterations:[1,4294967295],bindingMode:[0,2]},
  native_scram_login:{base:word,n:[0,2147483647],userBytes:word,passwordBytes:word,nonceBytes:word,bindingBytes:word,
    maxIterations:[1,4294967295],bindingMode:[0,2]}
});
function readProgram(module){return compileNative(readSelfhostSource(module).replace(/^import\s+std\/[^\n]*\n?/gm,""));}
export function readScramProgram(){return readProgram(scramModule);}
export function readPostgresScramProgram(){return readProgram(postgresScramModule);}
export function readScramExampleProgram(){return readProgram(nativeScramExampleModule);}
export function compileScramEntry(program,name,{cryptoAcceleration="auto"}={}){
  if(!Object.hasOwn(scramDomains,name))throw new Error("Unknown native authentication entry: "+name);
  const pbkdf=name==="pbkdf2_sha256",options={isolate:true,regionOptions:{kind:"u32",preciseDomains:true,
    entryDomains:scramDomains[name],cryptoAcceleration,
    ...(pbkdf?{zeroOwned:true,outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}:{})}};
  const artifact=compileNativeLinuxExecutable(program,name,options);
  const independentlyReplayed=verifyNativeLinuxExecutable(program,name,artifact.image,options);
  if(JSON.stringify(independentlyReplayed)!==JSON.stringify(artifact.manifest))throw new Error("Native authentication artifact replay mismatch");
  return {...artifact,options};
}
export function compileScramWasm(program=readScramExampleProgram()){
  const entries=Object.keys(scramDomains),options={fields:[{base:0,stride:4,offset:0,kind:"u32"}],entries,
    entryDomains:scramDomains,preciseDomains:true,relocatable:true,multiRegion:true},
    artifact=compileNativeRecordBuffer(program,options),module=new WebAssembly.Module(artifact.bytes),
    imports=WebAssembly.Module.imports(module),exports=WebAssembly.Module.exports(module);
  if(imports.length!==1||imports[0].module!=="env"||imports[0].name!=="memory"||imports[0].kind!=="memory")
    throw new Error("Unexpected authentication WebAssembly import ABI");
  return {bytes:artifact.bytes,manifest:{schema:"gs-code/native-authentication-wasm-v1",sourceSemanticHash:program.semanticHash,
    bytes:artifact.bytes.length,sha256:createHash("sha256").update(artifact.bytes).digest("hex"),imports,exports,
    entryDomains:scramDomains,abi:{word:"u32le",regionArguments:"word count, then byte base, per region",scalarArguments:"i64",ownedRegion:0}}};
}
export function buildNativeScram(directory,{cryptoAcceleration="auto"}={}){
  const out=resolve(directory),program=readScramProgram(),postgres=readPostgresScramProgram(),example=readScramExampleProgram();mkdirSync(out,{recursive:true});
  const entries={};
  for(const name of Object.keys(scramDomains)){
    const selected=name==="native_scram_login"?example:name.startsWith("pg_scram_")?postgres:program,artifact=compileScramEntry(selected,name,{cryptoAcceleration}),
      filename=name.replaceAll("_","-")+".elf";
    writeFileSync(join(out,filename),artifact.image,{mode:0o700});
    entries[name]={file:filename,sourceSemanticHash:selected.semanticHash,...artifact.manifest};
  }
  const portable=compileScramWasm(example),wasmFile="native-authentication.wasm";writeFileSync(join(out,wasmFile),portable.bytes);
  const receipt={schema:"gs-code/native-authentication-build-v1",semanticHash:program.semanticHash,
    postgresSemanticHash:postgres.semanticHash,exampleSemanticHash:example.semanticHash,
    sources:scramSources,postgresSources:postgresScramSources,exampleSource:"examples/native-scram.gs",entries,
    wasm:{file:wasmFile,...portable.manifest}};
  writeFileSync(join(out,"manifest.json"),JSON.stringify(receipt,null,2)+"\n");return receipt;
}
function main(args){
  const scalar=args.includes("--scalar"),check=args.includes("--check"),values=args.filter(v=>v!=="--scalar"&&v!=="--check");
  if(values.length>1||values.some(v=>v.startsWith("--"))||(!check&&values.length!==1))
    throw new Error("Usage: node scripts/build-native-scram.mjs <output-directory> [--scalar], or --check [--scalar]");
  if(check&&values.length)throw new Error("--check creates and removes its own temporary output directory");
  const directory=check?mkdtempSync(join(tmpdir(),"gs-native-authentication-")):values[0];
  try{const receipt=buildNativeScram(directory,{cryptoAcceleration:scalar?"scalar":"auto"});
    console.log(JSON.stringify({semanticHash:receipt.semanticHash,postgresSemanticHash:receipt.postgresSemanticHash,
      entries:Object.fromEntries(Object.entries(receipt.entries).map(([k,v])=>[k,{bytes:v.bytes,imageHash:v.imageHash}])),
      wasm:{file:receipt.wasm.file,bytes:receipt.wasm.bytes,sha256:receipt.wasm.sha256},
      ...(check?{temporaryOutputRemoved:true}:{directory:resolve(directory)})},null,2));
  }finally{if(check)rmSync(directory,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  try{main(process.argv.slice(2));}catch(error){console.error(error.stack??error.message);process.exitCode=1;}
}

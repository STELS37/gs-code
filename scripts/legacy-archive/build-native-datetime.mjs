#!/usr/bin/env node
// Bootstrap orchestration only. Calendar and scheduling semantics live in GS.
import {readFileSync,mkdirSync,writeFileSync,renameSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {compileNative} from "../../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../../src/native-machine-linux-verify.mjs";
import {compileNativeLinuxClockExecutable,verifyNativeLinuxClockExecutable} from "../../src/native-machine-linux-clock.mjs";
export const datetimeClockOperations=Object.freeze(["snapshot","sleep-monotonic","sleep-boottime","calendar-input"]);

const root=fileURLToPath(new URL("../../",import.meta.url));
const sourcePaths=["src/stdlib/datetime.gs","examples/native-deadline.gs"];
const safe=9007199254740991;
export const datetimeTargets=Object.freeze([
  {name:"parse",entry:"dt_parse",kind:"s32",owned:true,workspace:16,inputRegions:1,scalars:[],output:"s32-cells"},
  {name:"format",entry:"dt_format_utc",kind:"s32",owned:true,workspace:32,inputRegions:0,scalars:["millis"],output:"ascii",
    outputSlice:{statusWord:0,startWord:1,lengthWord:2,successValue:1}},
  {name:"timespec",entry:"dt_format_timespec",kind:"s32",owned:true,workspace:40,inputRegions:0,scalars:["seconds","nanoseconds"],output:"ascii",
    entryDomains:{seconds:[-62167219200,253402300799],nanoseconds:[0,999999999]},
    outputSlice:{statusWord:0,startWord:1,lengthWord:2,successValue:1}},
  {name:"civil",entry:"dt_civil",kind:"s32",owned:true,workspace:16,inputRegions:0,scalars:["millis","offset"],output:"s32-cells",
    entryDomains:{offset:[-1439,1439]}},
  {name:"deadline",entry:"deadline_evaluate",kind:"s32",owned:true,workspace:19,inputRegions:1,scalars:["now"],output:"s32-cells"},
  {name:"retry",entry:"dt_retry_into",kind:"safe64",owned:true,workspace:2,inputRegions:0,scalars:["attempt","initial","cap"],output:"i64-cells",
    entryDomains:{attempt:[-1,safe],initial:[-1,safe],cap:[-1,safe]}},
  {name:"lease",entry:"deadline_lease",kind:"s32",owned:false,workspace:0,inputRegions:0,scalars:["now","acquired","ttl"],output:"i64"},
  {name:"daily",entry:"deadline_daily",kind:"s32",owned:false,workspace:0,inputRegions:0,scalars:["now","offset","h","m","second"],output:"i64",
    entryDomains:{offset:[-1439,1439],h:[0,23],m:[0,59],second:[0,59]}},
  {name:"http-parse",entry:"dt_http_parse",kind:"s32",owned:true,workspace:16,inputRegions:1,scalars:["now"],output:"s32-cells"},
  {name:"http-format",entry:"dt_http_format",kind:"s32",owned:true,workspace:37,inputRegions:0,scalars:["millis"],output:"ascii",
    outputSlice:{statusWord:0,startWord:1,lengthWord:2,successValue:1}},
  {name:"http-retry-after",entry:"dt_http_retry_after",kind:"s32",owned:true,workspace:17,inputRegions:1,scalars:["now","cap"],output:"s32-cells",
    entryDomains:{cap:[-2147483648,2147483647]}}
]);
export function datetimeSource(){
  return sourcePaths.map(path=>readFileSync(join(root,path),"utf8").replace(/^import\s+std\/[^\n]*\n?/gm,"")).join("\n");
}
export function datetimeCompileOptions(target,{residentCapacity}={}){
  const regionOptions={kind:target.kind,preciseDomains:true,
    ...(target.owned?{zeroOwned:true}:{}),
    ...(target.entryDomains?{entryDomains:target.entryDomains}:{}),
    ...(target.outputSlice?{outputSlice:target.outputSlice}:{}),
    ...(residentCapacity!==undefined?{resident:{capacityBytes:residentCapacity}}:{})};
  return {regionOptions,isolate:true};
}
export function compileDatetimeWasm(target,program=compileNative(datetimeSource())){
  const width=target.kind==="safe64"?8:4;
  const fn=program.functions.find(fn=>fn.name===target.entry);
  if(!fn)throw new Error("Unknown datetime entry: "+target.entry);
  const domains=Object.fromEntries(fn.parameters.filter(p=>p.type==="int").map(p=>
    [p.name,target.entryDomains?.[p.name]??[-safe,safe]]));
  return compileNativeRecordBuffer(program,{fields:[{base:0,stride:width,offset:0,kind:target.kind}],
    entries:[target.entry],entryDomains:{[target.entry]:domains},
    relocatable:true,multiRegion:true,wordABI:true,preciseDomains:true});
}
export function buildDatetimeArtifacts(destination,{residentCapacity}={}){
  const source=datetimeSource(),program=compileNative(source),artifacts=[];
  // Complete compilation and independent replay before publishing any image.
  for(const target of datetimeTargets){
    const options=datetimeCompileOptions(target,{residentCapacity});
    const artifact=compileNativeLinuxExecutable(program,target.entry,options);
    const verified=verifyNativeLinuxExecutable(program,target.entry,artifact.image,options);
    if(JSON.stringify(verified)!==JSON.stringify(artifact.manifest))
      throw new Error("Datetime artifact verification differs: "+target.name);
    artifacts.push({target,options,...artifact});
  }
  const clocks=datetimeClockOperations.map(operation=>{
    const artifact=compileNativeLinuxClockExecutable({operation});
    return {...artifact,manifest:verifyNativeLinuxClockExecutable(artifact.image,{operation})};
  });
  const wasm=datetimeTargets.map(target=>{
    const artifact=compileDatetimeWasm(target,program),replay=compileDatetimeWasm(target,program);
    if(!WebAssembly.validate(artifact.bytes)||!Buffer.from(artifact.bytes).equals(Buffer.from(replay.bytes)))
      throw new Error("Datetime Wasm artifact does not reproduce: "+target.name);
    return {target,...artifact};
  });
  mkdirSync(destination,{recursive:true});
  const manifest={schema:"gs-code/native-datetime-bundle-v1",target:"linux-x86_64-elf",
    sourceSha256:createHash("sha256").update(source).digest("hex"),sources:sourcePaths,
    ...(residentCapacity===undefined?{}:{residentCapacity}),artifacts:[]};
  for(const artifact of artifacts){
    const filename="gs-datetime-"+artifact.target.name+".elf";
    const file=join(destination,filename),staging=file+"."+process.pid+".tmp";
    try{writeFileSync(staging,artifact.image,{mode:0o700,flag:"wx"});renameSync(staging,file);}
    finally{rmSync(staging,{force:true});}
    manifest.artifacts.push({...artifact.target,file:filename,bytes:artifact.image.length,
      sha256:createHash("sha256").update(artifact.image).digest("hex"),options:artifact.options,
      verification:artifact.manifest.status,runtime:artifact.manifest.runtime});
  }
  manifest.clockArtifacts=[];
  for(const artifact of clocks){
    const filename="gs-clock-"+artifact.manifest.operation+".elf";
    const file=join(destination,filename),staging=file+"."+process.pid+".tmp";
    try{writeFileSync(staging,artifact.image,{mode:0o700,flag:"wx"});renameSync(staging,file);}
    finally{rmSync(staging,{force:true});}
    manifest.clockArtifacts.push({...artifact.manifest,file:filename});
  }
  manifest.wasmArtifacts=[];
  for(const artifact of wasm){
    const filename="gs-datetime-"+artifact.target.name+".wasm";
    const file=join(destination,filename),staging=file+"."+process.pid+".tmp";
    try{writeFileSync(staging,artifact.bytes,{mode:0o600,flag:"wx"});renameSync(staging,file);}
    finally{rmSync(staging,{force:true});}
    manifest.wasmArtifacts.push({name:artifact.target.name,entry:artifact.target.entry,file:filename,
      bytes:artifact.bytes.length,sha256:createHash("sha256").update(artifact.bytes).digest("hex"),
      verification:"reproduced",target:"wasm32",imports:["env.memory"],
      regionKind:artifact.target.kind,workspace:artifact.target.workspace,
      wordEntry:artifact.target.entry+"$word",wordSignature:artifact.wordSignatures[artifact.target.entry],
      scalarABI:"entry uses i64 scalars; wordEntry uses wordSignature"});
  }
  const file=join(destination,"manifest.json"),staging=file+"."+process.pid+".tmp";
  try{writeFileSync(staging,JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});renameSync(staging,file);}
  finally{rmSync(staging,{force:true});}
  return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const args=process.argv.slice(2);
    if(args.length<1||args.length>2)throw new Error("Usage: node scripts/build-native-datetime.mjs OUTPUT_DIRECTORY [RESIDENT_CAPACITY_BYTES]");
    const residentCapacity=args[1]===undefined?undefined:Number(args[1]);
    if(residentCapacity!==undefined&&(!Number.isSafeInteger(residentCapacity)||residentCapacity<256||residentCapacity>0xffffffff))
      throw new Error("Resident capacity must fit the existing native region ABI and all target headers");
    console.log(JSON.stringify(buildDatetimeArtifacts(resolve(args[0]),{residentCapacity}),null,2));
  }catch(error){console.error(error.stack??String(error));process.exitCode=1;}
}

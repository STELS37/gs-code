#!/usr/bin/env node
// Bootstrap orchestration: protocol/application behavior and entry code are GS.
import {readFileSync,mkdirSync,writeFileSync,renameSync,rmSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {compileNative} from "../../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../../src/native-machine-linux-verify.mjs";
import {compileNativeLinuxWebSocket,verifyNativeLinuxWebSocket} from "../../src/native-machine-linux-websocket.mjs";
const root=fileURLToPath(new URL("../../",import.meta.url)),hash=bytes=>createHash("sha256").update(bytes).digest("hex");
export const websocketSourcePaths=Object.freeze(["src/stdlib/websocket.gs","examples/native-websocket.gs"]);
export const websocketPortableEntries=Object.freeze(["ws_receive","ws_frame","ws_frame_range","ws_send","ws_send_range",
  "ws_accept","ws_accept_range","ws_upgrade","ws_upgrade_range","websocket_reply","websocket_endpoint"]);
export function websocketSource(){return websocketSourcePaths.map(path=>readFileSync(join(root,path),"utf8").replace(/^import\s+std\/[^\n]*\n?/gm,"")).join("\n");}
export function compileWebSocketWasm(program=compileNative(websocketSource())){
  return compileNativeRecordBuffer(program,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],
    entries:websocketPortableEntries,relocatable:true,multiRegion:true});
}
export function buildWebSocketArtifacts(destination,{residentCapacity=1048576,socket={}}={}){
  if(!Number.isSafeInteger(residentCapacity)||residentCapacity<512||residentCapacity>0xffffffff)
    throw new Error("Resident capacity does not fit the WebSocket region ABI");
  const source=websocketSource(),program=compileNative(source),example=readFileSync(join(root,"examples/native-websocket.gs"),"utf8"),artifacts=[];
  const targets=[
    {file:"gs-websocket-worker.elf",entry:"websocket_endpoint",options:{isolate:true,regionOptions:{kind:"u32",resident:{capacityBytes:residentCapacity}}},purpose:"persistent-region-protocol-worker"},
    {file:"gs-websocket-accept.elf",entry:"ws_accept",options:{isolate:true,regionOptions:{kind:"u32",zeroOwned:true,
      outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}},purpose:"standalone-accept-token"}
  ];
  for(const target of targets){
    const a=compileNativeLinuxExecutable(program,target.entry,target.options),verified=verifyNativeLinuxExecutable(program,target.entry,a.image,target.options);
    if(JSON.stringify(verified)!==JSON.stringify(a.manifest))throw new Error("Native WebSocket receipt did not reproduce: "+target.entry);
    artifacts.push({...target,bytes:a.image,manifest:a.manifest});
  }
  const server=compileNativeLinuxWebSocket(example,"websocket_echo",socket),verified=verifyNativeLinuxWebSocket(example,"websocket_echo",server.image,socket);
  if(JSON.stringify(verified)!==JSON.stringify(server.manifest))throw new Error("Native WebSocket socket receipt did not reproduce");
  artifacts.push({file:"gs-websocket-service.elf",entry:"websocket_echo",purpose:"persistent-connected-socket-service",bytes:server.image,manifest:server.manifest});
  const wasm=compileWebSocketWasm(program),replay=compileWebSocketWasm(program);
  if(!WebAssembly.validate(wasm.bytes)||!Buffer.from(wasm.bytes).equals(Buffer.from(replay.bytes)))throw new Error("WebSocket WebAssembly did not reproduce");
  const imports=WebAssembly.Module.imports(new WebAssembly.Module(wasm.bytes));
  if(JSON.stringify(imports)!==JSON.stringify([{module:"env",name:"memory",kind:"memory"}]))throw new Error("Unexpected WebSocket WebAssembly host dependency");
  artifacts.push({file:"gs-websocket.wasm",purpose:"portable-protocol-component",bytes:wasm.bytes,
    manifest:{target:"wasm32",entries:websocketPortableEntries,imports,regionKind:"u32",scalarABI:"i64",verification:"reproduced"}});
  const manifest={schema:"gs-code/native-websocket-bundle-v1",sourceSha256:hash(source),semanticHash:program.semanticHash,residentCapacity,
    sources:websocketSourcePaths.map(path=>({path,sha256:hash(readFileSync(join(root,path)))})),
    bootstrap:{runtime:"node",applicationRuntimeRequiresNode:false},artifacts:[]};
  // Publish only after every target has compiled and independently reproduced.
  // Individual files are atomic; the manifest is the final publication receipt.
  mkdirSync(destination,{recursive:true});
  const publish=(name,bytes,mode)=>{
    const file=join(destination,name),staging=file+"."+process.pid+".tmp";
    try{writeFileSync(staging,bytes,{mode,flag:"wx"});renameSync(staging,file);}
    finally{rmSync(staging,{force:true});}
  };
  for(const a of artifacts){
    publish(a.file,a.bytes,a.file.endsWith(".elf")?0o755:0o644);
    manifest.artifacts.push({file:a.file,entry:a.entry,purpose:a.purpose,bytes:a.bytes.length,sha256:hash(a.bytes),options:a.options,manifest:a.manifest});
  }
  publish("manifest.json",JSON.stringify(manifest,null,2)+"\n",0o644);
  return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const args=process.argv.slice(2);
    if(args.length<1||args.length>2)throw new Error("Usage: node scripts/build-native-websocket.mjs OUTPUT_DIRECTORY [RESIDENT_CAPACITY_BYTES]");
    const options=args[1]===undefined?{}:{residentCapacity:Number(args[1])};
    console.log(JSON.stringify(buildWebSocketArtifacts(resolve(args[0]),options),null,2));
  }catch(error){console.error(error.stack??String(error));process.exitCode=1;}
}

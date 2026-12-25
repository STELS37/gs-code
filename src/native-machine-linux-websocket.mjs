// Build-time composition only. The deployed ELF owns HTTP upgrade, persistent
// WebSocket framing, application callbacks and socket I/O without a JS runtime.
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "./native-language.mjs";
import {nativeHttpRuntimeSource} from "./native-machine-linux-http.mjs";
import {linuxRegionPlan} from "./native-machine-linux-regions-domain.mjs";
import {buildNativeLinuxElf,createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";
import {checkNativeLinuxElfHeader} from "./native-machine-linux-header-verify.mjs";
import {nativeFunctions as record} from "../scripts/legacy-archive/generated/native-elf-record.mjs";
import {nativeFunctions as elf} from "../scripts/legacy-archive/generated/native-elf.mjs";
const source=path=>readFileSync(new URL(path,import.meta.url),"utf8");
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
export function nativeWebSocketRuntimeSource(){
  return nativeHttpRuntimeSource()+"\n"+source("./stdlib/websocket.gs")+"\n"+source("./stdlib/websocket-http.gs");
}
function configuration(options){
  const {requestBytes=16384,messageBytes=1048576,chunkBytes=16384,
    responseBytes=Math.max(388,messageBytes+80),timeoutMs=30000,idleTimeoutMs=0,drainTimeoutMs=1000,admission=null,...extra}=options;
  if(Object.keys(extra).length)throw new Error("Unknown native WebSocket option: "+Object.keys(extra).join(","));
  if(admission!==null&&(typeof admission!=="string"||!admission.length))throw new Error("Invalid native WebSocket admission entry");
  const minimum={requestBytes:4,messageBytes:0,chunkBytes:1,responseBytes:388,timeoutMs:0,idleTimeoutMs:0,drainTimeoutMs:1};
  for(const [key,value] of Object.entries({requestBytes,messageBytes,chunkBytes,responseBytes,timeoutMs,idleTimeoutMs,drainTimeoutMs}))
    if(!Number.isSafeInteger(value)||value<minimum[key]||value>0x7fffffff)throw new Error("Invalid native WebSocket "+key);
  const align=n=>Math.ceil(n/4)*4,outputBytes=align(responseBytes),receiveOffset=outputBytes,
    receiveBytes=256+align(messageBytes),requestOffset=receiveOffset+receiveBytes,
    requestStateBytes=128+5*align(requestBytes),wireOffset=requestOffset+requestStateBytes,
    wireBytes=align(Math.max(requestBytes,chunkBytes))+4,totalBytes=wireOffset+wireBytes;
  // The entry uses signed disp32 addressing. Four padding bytes admit a
  // borrowed u32 view starting at any consumed byte, without copying input.
  if(totalBytes>0x7fffffff)throw new Error("Native WebSocket arena exceeds its signed entry displacement domain");
  return {requestBytes,messageBytes,chunkBytes,responseBytes,timeoutMs,idleTimeoutMs,drainTimeoutMs,admission,
    layout:{outputBytes,receiveOffset,receiveBytes,requestOffset,requestStateBytes,wireOffset,wireBytes,totalBytes}};
}
function prepare(input,name,options){
  if(typeof input!=="string")throw new Error("Native WebSocket compilation expects GS source");
  const settings=configuration(options),text=nativeWebSocketRuntimeSource()+"\n"+input.replace(/^import\s+std\/[^\n]*\n?/gm,""),program=compileNative(text),
    fn=program.functions.find(f=>f.name===name);
  if(!fn||fn.resultType!=="ints"||fn.parameters.length!==2||fn.parameters.some(p=>p.type!=="ints"))
    throw new Error("Native WebSocket handler needs (output:ints,event:ints)->ints");
  const names={parser:"http_server_feed",status:"http_server_status",expect:"http_server_continue",
    headers:"ws_http_headers",upgrade:"ws_upgrade_range",receive:"ws_receive",application:name,
    control:"ws_server_control",close:"ws_server_close",error:"ws_http_error"},kernels={};
  if(settings.admission!==null){
    const check=program.functions.find(f=>f.name===settings.admission);
    if(!check||check.resultType!=="int"||check.parameters.length!==2||check.parameters.some(p=>p.type!=="ints"))
      throw new Error("Native WebSocket admission needs (request:ints,wire:ints)->int");
    names.authorize=settings.admission;
  }
  for(const [label,entry] of Object.entries(names))kernels[label]=linuxRegionPlan(program,entry,{kind:"u32"});
  const templateSource=source("./selfhost/elf-http.gs")+"\n"+source("./selfhost/elf-websocket.gs"),
    templates=compileNative(templateSource),gs=Object.fromEntries(templates.functions.map(f=>
      [f.name,()=>runNativeProgram(templates,f.name,{})]));
  return {settings,program,kernels,gs,sourceHash:hash(text),templateHash:hash(templateSource)};
}
function materialize(plan){
  const {settings,kernels,gs}=plan,{requestBytes,chunkBytes,timeoutMs,idleTimeoutMs,drainTimeoutMs,layout}=settings,
    {outputBytes,receiveOffset,receiveBytes,requestOffset,requestStateBytes,wireOffset,wireBytes,totalBytes}=layout,
    link=createLinuxTemplateLinker(),{emit,mark}=link;
  const slot=(offset,value)=>emit(gs.http_slot(),value,offset),jump=label=>emit(record.record_jump(),label),
    vector=(offset,values)=>values.forEach((v,i)=>slot(offset+8*i,v)),
    httpStatus=code=>emit(gs.http_state_word(),12,code);
  const call=(name,at,failure)=>{
    const kernel=kernels[name];
    if(kernel.guardName){emit(record.record_call(),at,name+"_guard",failure);emit(record.record_admit(),failure);}
    emit(record.record_call(),at,name+"_kernel",failure);
  };
  const timeout=(ms,opt,failure)=>{
    slot(128,Math.floor(ms/1000));slot(136,(ms%1000)*1000);emit(gs.http_socket_timeout(),opt,failure);
  };
  const response=(failure,next)=>emit(gs.http_response(),failure,failure,outputBytes,failure,failure,"send",next);
  emit(gs.http_frame());emit(record.record_resident_allocate(),totalBytes);emit(record.record_map(),"allocation");
  vector(0,[requestStateBytes/4,requestOffset,wireBytes/4,wireOffset,0]);
  vector(48,[outputBytes/4,0,requestStateBytes/4,requestOffset,wireBytes/4,wireOffset]);
  vector(144,[requestStateBytes/4,requestOffset,wireBytes/4,wireOffset,requestBytes]);
  timeout(timeoutMs,20,"io");timeout(timeoutMs,21,"io");
  mark("httpRead");
  emit(gs.http_receive(),requestBytes,"httpCapacity",wireOffset,"httpRead","httpTimeout","httpEof","io");
  call("parser",0,"httpInternal");call("status",144,"httpInternal");
  emit(gs.http_dispatch(),"httpIncomplete","httpHeaders","httpError");
  mark("httpIncomplete");call("expect",144,"httpInternal");
  emit(gs.http_expect(),"httpRead","httpRead","continueBytes","send","httpRead");
  mark("httpHeaders");call("headers",48,"httpInternal");
  emit(gs.wse_admit(),"httpError");
  if(kernels.authorize){call("authorize",144,"httpInternal");emit(gs.wse_authorize(),"httpError");}
  vector(0,[outputBytes/4,0,wireBytes/4,wireOffset]);
  call("upgrade",0,"httpInternal");response("httpInternal","wsBegin");
  mark("httpCapacity");httpStatus(431);jump("httpError");
  mark("httpTimeout");httpStatus(408);jump("httpError");
  mark("httpEof");emit(gs.http_empty_eof(),"clean","httpBad");
  mark("httpBad");httpStatus(400);jump("httpError");
  mark("httpInternal");httpStatus(500);jump("httpError");
  mark("httpError");call("error",48,"io");response("io","finish");

  mark("wsBegin");emit(gs.wse_begin(),requestOffset+4);
  // Established WebSockets have an independent receive-idle policy.
  timeout(idleTimeoutMs,20,"io");
  vector(0,[receiveBytes/4,receiveOffset,0,wireOffset,0,0]);
  vector(48,[outputBytes/4,0,receiveBytes/4,receiveOffset]);
  mark("wsWindow");emit(gs.wse_window(),"wsInternal","wsRead",wireOffset);
  call("receive",0,"wsInternal");
  emit(gs.wse_advance(),receiveOffset+4,"wsInternal",receiveOffset,
    "wsApplication","wsApplication","wsControl","wsInternal","wsControl","wsInternal","wsWindow");
  mark("wsRead");emit(gs.wse_read(),wireOffset,chunkBytes,"wsRead","io");jump("wsWindow");
  mark("wsApplication");call("application",48,"wsInternal");
  emit(gs.wse_application_status(),"wsResponse","wsAfterOutput","wsOutputCapacity","wsInternal");
  mark("wsControl");call("control",48,"wsInternal");emit(gs.wse_no_output(),"wsAfterOutput");
  mark("wsResponse");response("wsInternal","wsAfterOutput");
  mark("wsAfterOutput");emit(gs.wse_continue(),"finish","wsWindow");
  mark("wsOutputCapacity");slot(160,1009);jump("wsClose");
  mark("wsInternal");slot(160,1011);
  mark("wsClose");slot(112,1);vector(144,[outputBytes/4,0]);call("close",144,"io");response("io","finish");

  mark("finish");emit(gs.http_shutdown());timeout(drainTimeoutMs,20,"clean");mark("drain");
  emit(gs.http_drain(),wireOffset,wireBytes,"drain","drain");
  mark("clean");emit(elf.elf_exit(0n));
  mark("io");emit(elf.elf_exit(2n));
  mark("allocation");emit(elf.elf_exit(4n));
  mark("send");emit(gs.http_send_start(),"sendDone");mark("sendLoop");
  emit(gs.http_send_socket());emit(gs.http_send_advance(),"sendLoop","io","sendLoop");
  mark("sendDone");emit(gs.http_return());
  mark("continueBytes");link.append(gs.http_continue_bytes().map(Number));
  const kernelOffsets={};
  for(const [name,kernel] of Object.entries(kernels)){
    if(kernel.guardName)mark(name+"_guard",kernel.kernel.entrypoints[kernel.guardName]);
    mark(name+"_kernel",kernel.kernel.entrypoints[kernel.fn.name]);
    kernelOffsets[name]={offset:176+link.offset(),bytes:kernel.kernel.bytes.length};link.append(kernel.kernel.bytes);
  }
  return {image:buildNativeLinuxElf(link.finish()),kernelOffsets};
}
function receipt(plan,image,kernelOffsets){
  checkNativeLinuxElfHeader(image);
  return {schema:"gs-code/native-websocket-linux-v1",target:"x86_64-linux",entry:plan.kernels.application.fn.name,
    semanticHash:plan.program.semanticHash,sourceHash:plan.sourceHash,templateHash:plan.templateHash,
    imageHash:hash(image),bytes:image.length,settings:plan.settings,kernelOffsets,
    runtime:{interpreter:false,dynamicLinker:false,libc:false,node:false,
      connection:"inherited-connected-socket-fd0",concurrency:"external-socket-activation",messagesPerProcess:"multiple",
      systemCalls:["read","mmap","sendto","setsockopt","shutdown","exit"]},
    verification:{header:"independently-decoded",body:"canonical-reproduction",semanticMachineEquivalence:false}};
}
export function compileNativeLinuxWebSocket(input,name,options={}){
  const plan=prepare(input,name,options),{image,kernelOffsets}=materialize(plan);
  return {image,manifest:receipt(plan,image,kernelOffsets)};
}
export function verifyNativeLinuxWebSocket(input,name,bytes,options={}){
  if(!(bytes instanceof Uint8Array))throw new Error("Expected native WebSocket executable bytes");
  const plan=prepare(input,name,options),{image,kernelOffsets}=materialize(plan);
  if(!image.equals(Buffer.from(bytes)))throw new Error("Native WebSocket executable differs from canonical GS compilation");
  return receipt(plan,image,kernelOffsets);
}

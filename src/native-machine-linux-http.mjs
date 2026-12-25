import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { compileNative, runNativeProgram } from './native-language.mjs';
import { readSelfhostSource, nativeHttpServerModule } from './selfhost/modules.mjs';
import { linuxRegionPlan } from './native-machine-linux-regions.mjs';
import { buildNativeLinuxElf, createLinuxTemplateLinker } from './native-machine-linux.mjs';
import { checkNativeLinuxElfHeader } from './native-machine-linux-verify.mjs';
import { nativeFunctions as record } from '../scripts/legacy-archive/generated/native-elf-record.mjs';
import { nativeFunctions as elf } from '../scripts/legacy-archive/generated/native-elf.mjs';

// Build-time adapter for GS-owned HTTP parsing, responses and Linux entry.
// Deployment is a static ELF on an inherited connection, not a JS server.

const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const source=path=>readFileSync(new URL(path,import.meta.url),"utf8");
export function nativeHttpRuntimeSource(){
  return readSelfhostSource(nativeHttpServerModule);
}
function parseIpv4Le(host){
  if(typeof host!=="string")throw new Error("Invalid native HTTP host");
  const parts=host.split(".");
  if(parts.length!==4)throw new Error("Invalid native HTTP host: "+host);
  const nums=parts.map(p=>{if(!/^(0|[1-9][0-9]{0,2})$/.test(p))throw new Error("Invalid native HTTP host: "+host);const n=Number(p);if(n<0||n>255)throw new Error("Invalid native HTTP host: "+host);return n;});
  return ((nums[0]|(nums[1]<<8)|(nums[2]<<16)|(nums[3]<<24))>>>0);
}
function parseIpv6Words(host){
  if(typeof host!=="string"||!host.includes(":")||host.includes("%")||host.includes("[")||host.includes("]"))
    throw new Error("Invalid native HTTP host: "+host);
  if(host.includes(":::"))throw new Error("Invalid native HTTP host: "+host);
  const halves=host.split("::");
  if(halves.length>2)throw new Error("Invalid native HTTP host: "+host);
  const parseGroup=g=>{
    if(!/^[0-9a-fA-F]{1,4}$/.test(g))throw new Error("Invalid native HTTP host: "+host);
    return parseInt(g,16);
  };
  const parseSide=side=>{
    if(side==="")return [];
    const parts=side.split(":");
    if(parts.some(p=>p===""))throw new Error("Invalid native HTTP host: "+host);
    return parts;
  };
  const leftParts=parseSide(halves[0]);
  const rightParts=halves.length===2?parseSide(halves[1]):[];
  let rightNums=[];
  const tail=rightParts.length?rightParts[rightParts.length-1]:(halves.length===1&&leftParts.length?leftParts[leftParts.length-1]:"");
  if(tail.includes(".")){
    const ip4=parseIpv4Le(tail);
    const a=(((ip4&0xff)<<8)|((ip4>>>8)&0xff))>>>0;
    const b=((((ip4>>>16)&0xff)<<8)|((ip4>>>24)&0xff))>>>0;
    if(rightParts.length){rightParts.pop();rightNums=[a,b];}
    else{leftParts.pop();rightNums=[a,b];}
  }
  const left=leftParts.map(parseGroup);
  const right=(halves.length===2?rightParts.map(parseGroup):[]).concat(rightNums);
  if(halves.length===1){
    const all=left.concat(right);
    if(all.length!==8)throw new Error("Invalid native HTTP host: "+host);
    return [0,2,4,6].map(i=>(((all[i]>>>8)&0xff)|((all[i]&0xff)<<8)|(((all[i+1]>>>8)&0xff)<<16)|((all[i+1]&0xff)<<24))>>>0);
  }
  const missing=8-left.length-right.length;
  if(missing<1)throw new Error("Invalid native HTTP host: "+host);
  const all=left.concat(new Array(missing).fill(0),right);
  return [0,2,4,6].map(i=>(((all[i]>>>8)&0xff)|((all[i]&0xff)<<8)|(((all[i+1]>>>8)&0xff)<<16)|((all[i+1]&0xff)<<24))>>>0);
}
function configuration(options){
  const {transport="socket",requestBytes=1048576,bodyBytes=requestBytes,
    responseBytes=bodyBytes+4096,timeoutMs=30000,drainTimeoutMs=1000,
    port=8080,host="127.0.0.1",backlog=128,reusePort=false,keepAlive=false,...extra}=options;
  if(Object.keys(extra).length)throw new Error("Unknown native HTTP option: "+Object.keys(extra).join(","));
  if(!["socket","stdio","listen"].includes(transport))throw new Error("Invalid native HTTP transport");
  for(const [key,value] of Object.entries({requestBytes,bodyBytes,responseBytes,timeoutMs,drainTimeoutMs}))
    if(!Number.isSafeInteger(value)||value<({requestBytes:4,bodyBytes:0,responseBytes:256,timeoutMs:0,drainTimeoutMs:1}[key])||value>0x7fffffff)
      throw new Error("Invalid native HTTP "+key);
  if(transport==="listen"){
    if(!Number.isSafeInteger(port)||port<1||port>65535)throw new Error("Invalid native HTTP port");
    if(!Number.isSafeInteger(backlog)||backlog<1||backlog>4096)throw new Error("Invalid native HTTP backlog");
    if(typeof reusePort!=="boolean")throw new Error("Invalid native HTTP reusePort");
    if(typeof keepAlive!=="boolean")throw new Error("Invalid native HTTP keepAlive");
    if(typeof host==="string"&&host.includes(":"))parseIpv6Words(host);
    else parseIpv4Le(host);
  }
  const align=n=>Math.ceil(n/4)*4;
  // A four-byte field line is the densest descriptor source (20 bytes).
  // Bodies stay borrowed; only descriptor and output pages are committed.
  const output=align(responseBytes),state=128+5*align(requestBytes),wire=align(requestBytes),total=output+state+wire;
  if(total>0xffffffff)throw new Error("Native HTTP arena exceeds the record address domain");
  const base={transport,requestBytes,bodyBytes,responseBytes,timeoutMs,drainTimeoutMs,
    layout:{outputBytes:output,stateOffset:output,stateBytes:state,wireOffset:output+state,wireBytes:wire,totalBytes:total}};
  return transport==="listen"?{...base,host,port,backlog,reusePort,keepAlive}:base;
}
function prepare(input,name,options){
  if(typeof input!=="string")throw new Error("Native HTTP compilation expects GS source");
  const settings=configuration(options),runtime=nativeHttpRuntimeSource(),normalized=input.replace(/^import\s+std\/[^\n]*\n?/gm,""),program=compileNative(runtime+"\n"+normalized),
    handler=program.functions.find(f=>f.name===name);
  if(!handler||handler.resultType!=="ints"||handler.parameters.length!==3||handler.parameters.some(p=>p.type!=="ints"))
    throw new Error("Native HTTP handler needs (output:ints,request:ints,wire:ints)->ints");
  const parser=linuxRegionPlan(program,"http_server_feed",{kind:"u32",entryDomains:{n:[0,settings.requestBytes]}}),
    status=linuxRegionPlan(program,"http_server_status",{kind:"u32",entryDomains:{bodyLimit:[0,settings.bodyBytes]}}),
    expect=linuxRegionPlan(program,"http_server_continue",{kind:"u32"}),
    keepAliveKernel=settings.keepAlive?linuxRegionPlan(program,"http_server_keep_alive",{kind:"u32"}):null,
    application=linuxRegionPlan(program,name,{kind:"u32"}),errors=linuxRegionPlan(program,"http1_error_reply",{kind:"u32"});
  const templateSource=source("./selfhost/elf-http.gs"),templates=compileNative(templateSource),
    gs=Object.fromEntries(templates.functions.map(f=>[f.name,()=>runNativeProgram(templates,f.name,{})]));
  return {settings,program,parser,status,expect,keepAliveKernel,application,errors,gs,sourceHash:hash(runtime+"\n"+input),templateHash:hash(templateSource)};
}
function materialize(plan){
  const {settings,parser,status,expect,application,errors,gs}=plan,
    {transport,requestBytes,timeoutMs,drainTimeoutMs,layout}=settings,
    {outputBytes,stateOffset,stateBytes,wireOffset,wireBytes,totalBytes}=layout;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const slot=(offset,value)=>emit(gs.http_slot(),value,offset);
  const jump=label=>emit(record.record_jump(),label);
  const setStatus=code=>emit(gs.http_state_word(),12,code);
  function call(kernel,vector,label){
    if(kernel.guardName){emit(record.record_call(),vector,label+"_guard","internal");emit(record.record_admit(),"internal");}
    emit(record.record_call(),vector,label,"internal");
  }
  function timeout(ms,which,failure){
    slot(128,Math.floor(ms/1000));slot(136,(ms%1000)*1000);
    emit(gs.http_socket_timeout(),which,failure);
  }
  const isListen=transport==="listen",isSocket=transport==="socket"||isListen,isKeepAlive=isListen&&Boolean(settings.keepAlive);
  emit(isListen?gs.http_listen_frame():gs.http_frame());emit(record.record_resident_allocate(),totalBytes);emit(record.record_map(),"allocation");
  // Parser vector: state region, wire region, exact received-byte count.
  [stateBytes/4,stateOffset,wireBytes/4,wireOffset,0].forEach((v,i)=>slot(i*8,v));
  // Handler vector: output region, parsed request, borrowed wire.
  [outputBytes/4,0,stateBytes/4,stateOffset,wireBytes/4,wireOffset].forEach((v,i)=>slot(48+i*8,v));
  [stateBytes/4,stateOffset,wireBytes/4,wireOffset,settings.bodyBytes].forEach((v,i)=>slot(144+i*8,v));
  if(isListen){
    const htons=((settings.port&0xff)<<8)|(settings.port>>8);
    if(settings.host.includes(":")){
      const sockaddrLo=(((htons<<16)|10)>>>0);
      emit(gs.http_listen_socket6(),"setupFail","setupFail","setupFail");
      if(settings.reusePort)emit(gs.http_listen_reuseport(),"setupFail");
      emit(gs.http_listen_bind6(),sockaddrLo,...parseIpv6Words(settings.host),"setupFail",settings.backlog,"setupFail");
    }else{
      const sockaddrLo=(((htons<<16)|2)>>>0);
      emit(gs.http_listen_socket(),"setupFail","setupFail","setupFail");
      if(settings.reusePort)emit(gs.http_listen_reuseport(),"setupFail");
      emit(gs.http_listen_bind(),sockaddrLo,parseIpv4Le(settings.host),"setupFail",settings.backlog,"setupFail");
    }
    mark("accept");
    emit(gs.http_state_word(),stateOffset+120,0);
    emit(gs.http_state_word(),0,0);
    if(isKeepAlive)emit(gs.http_state_word(),20,0);
    emit(gs.http_listen_accept(),"accept");
  }
  if(isSocket){timeout(timeoutMs,20,"io");timeout(timeoutMs,21,"io");}
  if(isKeepAlive){
    mark("keepAliveNext");
    emit(gs.http_state_word(),stateOffset+120,0);
    emit(gs.http_state_word(),0,0);
    emit(gs.http_state_word(),20,0);
    emit(gs.http_reset_request());
  }
  mark("receive");
  emit(gs.http_receive(),requestBytes,"capacity",wireOffset,"receive","timeout","eof","io");
  call(parser,0,"parser");call(status,144,"status_kernel");
  emit(gs.http_dispatch(),"incomplete","application","error");
  mark("incomplete");
  call(expect,144,"expect_kernel");
  emit(gs.http_expect(),"receive","receive","continue","send","receive");
  mark("application");
  if(isKeepAlive){call(plan.keepAliveKernel,144,"keepalive_kernel");emit(gs.http_keepalive_store());}
  call(application,48,"application_kernel");jump("response");
  mark("capacity");setStatus(413);jump("error");
  mark("timeout");setStatus(408);jump("error");
  mark("eof");emit(gs.http_empty_eof(),"clean","badRequest");
  mark("badRequest");setStatus(400);jump("error");
  mark("internal");setStatus(500);jump("error");
  mark("error");
  if(isKeepAlive)emit(gs.http_state_word(),20,0);
  // Error production has no admission and terminates on its own failure,
  // rather than recursively trying to format another internal error.
  emit(record.record_call(),48,"error_kernel","io");
  mark("response");emit(gs.http_response(),"outputFailure","outputFailure",outputBytes,
    "outputFailure","outputFailure","send","finish");
  mark("outputFailure");
  if(isKeepAlive)emit(gs.http_state_word(),20,0);
  // A handler's invalid span is never sent. Reuse the GS error formatter
  // once; the independent second check terminates if it also cannot fit.
  setStatus(500);emit(record.record_call(),48,"error_kernel","io");
  emit(gs.http_response(),"io","io",outputBytes,"io","io","send","finish");
  mark("finish");
  if(isKeepAlive)emit(gs.http_keepalive_branch(),"keepAliveNext");
  if(isSocket){
    emit(gs.http_shutdown());timeout(drainTimeoutMs,20,"clean");mark("drain");
    emit(gs.http_drain(),wireOffset,wireBytes,"drain","drain");
  }
  if(isListen){
    mark("clean");emit(gs.http_close_client(),"accept");
    mark("io");emit(gs.http_close_client(),"accept");
    mark("setupFail");emit(elf.elf_exit(2n));
    mark("allocation");emit(elf.elf_exit(4n));
  }else{
    mark("clean");emit(elf.elf_exit(0n));
    mark("io");emit(elf.elf_exit(2n));
    mark("allocation");emit(elf.elf_exit(4n));
  }
  mark("send");emit(gs.http_send_start(),"sendDone");mark("sendLoop");
  emit(isSocket?gs.http_send_socket():gs.http_send_stdio());
  emit(gs.http_send_advance(),"sendLoop","io","sendLoop");
  mark("sendDone");emit(gs.http_return());
  mark("continue");link.append(gs.http_continue_bytes().map(Number));
  const kernelOffsets={};
  const kernels=[["parser",parser],["status_kernel",status],["expect_kernel",expect],["application_kernel",application],["error_kernel",errors]];
  if(isKeepAlive)kernels.push(["keepalive_kernel",plan.keepAliveKernel]);
  for(const [label,kernel] of kernels){
    if(kernel.guardName)mark(label+"_guard",kernel.kernel.entrypoints[kernel.guardName]);
    mark(label,kernel.kernel.entrypoints[kernel.fn.name]);
    kernelOffsets[label]={offset:176+link.offset(),bytes:kernel.kernel.bytes.length};link.append(kernel.kernel.bytes);
  }
  return {image:buildNativeLinuxElf(link.finish()),kernelOffsets};
}
function receipt(plan,image,kernelOffsets){
  checkNativeLinuxElfHeader(image);
  return {schema:"gs-code/native-http-linux-v1",target:"x86_64-linux",entry:plan.application.fn.name,
    semanticHash:plan.program.semanticHash,sourceHash:plan.sourceHash,templateHash:plan.templateHash,
    imageHash:hash(image),bytes:image.length,settings:plan.settings,kernelOffsets,
    runtime:{interpreter:false,dynamicLinker:false,libc:false,node:false,
      connection:plan.settings.transport==="listen"?"standalone-tcp-listener":plan.settings.transport==="socket"?"inherited-connected-socket-fd0":"stdin-stdout",
      concurrency:plan.settings.transport==="listen"?(plan.settings.reusePort?"multi-worker-reuseport":"persistent-accept-loop"):"external-socket-activation",
      keepAlive:Boolean(plan.settings.keepAlive),
      requestsPerProcess:plan.settings.transport==="listen"?"unlimited":1,
      systemCalls:plan.settings.transport==="listen"?["socket","fcntl","setsockopt","bind","listen","accept","dup2","close","read","mmap","sendto","shutdown","exit"]:plan.settings.transport==="socket"?["read","mmap","sendto","setsockopt","shutdown","exit"]:["read","mmap","write","exit"]},
    verification:{header:"independently-decoded",body:"canonical-reproduction",semanticMachineEquivalence:false}};
}
export function compileNativeLinuxHttp(input,name,options={}){
  const plan=prepare(input,name,options),{image,kernelOffsets}=materialize(plan);
  return {image,manifest:receipt(plan,image,kernelOffsets)};
}
export function verifyNativeLinuxHttp(input,name,bytes,options={}){
  if(!(bytes instanceof Uint8Array))throw new Error("Expected native HTTP executable bytes");
  const plan=prepare(input,name,options),{image,kernelOffsets}=materialize(plan);
  if(!image.equals(Buffer.from(bytes)))throw new Error("Native HTTP executable differs from canonical GS compilation");
  return receipt(plan,image,kernelOffsets);
}

// --- Merged from src/native-machine-linux-http.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Build-time composition only. The deployed ELF owns HTTP upgrade, persistent
// WebSocket framing, application callbacks and socket I/O without a JS runtime.
const _r12g1_source=path=>readFileSync(new URL(path,import.meta.url),"utf8");
const _r12g1_hash=bytes=>createHash("sha256").update(bytes).digest("hex");
export function nativeWebSocketRuntimeSource(){
  return nativeHttpRuntimeSource()+"\n"+_r12g1_source("./stdlib/websocket.gs")+"\n"+_r12g1_source("./stdlib/websocket-http.gs");
}
function _r12g1_configuration(options){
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
function _r12g1_prepare(input,name,options){
  if(typeof input!=="string")throw new Error("Native WebSocket compilation expects GS source");
  const settings=_r12g1_configuration(options),text=nativeWebSocketRuntimeSource()+"\n"+input.replace(/^import\s+std\/[^\n]*\n?/gm,""),program=compileNative(text),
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
  const templateSource=_r12g1_source("./selfhost/elf-http.gs")+"\n"+_r12g1_source("./selfhost/elf-websocket.gs"),
    templates=compileNative(templateSource),gs=Object.fromEntries(templates.functions.map(f=>
      [f.name,()=>runNativeProgram(templates,f.name,{})]));
  return {settings,program,kernels,gs,sourceHash:_r12g1_hash(text),templateHash:_r12g1_hash(templateSource)};
}
function _r12g1_materialize(plan){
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
function _r12g1_receipt(plan,image,kernelOffsets){
  checkNativeLinuxElfHeader(image);
  return {schema:"gs-code/native-websocket-linux-v1",target:"x86_64-linux",entry:plan.kernels.application.fn.name,
    semanticHash:plan.program.semanticHash,sourceHash:plan.sourceHash,templateHash:plan.templateHash,
    imageHash:_r12g1_hash(image),bytes:image.length,settings:plan.settings,kernelOffsets,
    runtime:{interpreter:false,dynamicLinker:false,libc:false,node:false,
      connection:"inherited-connected-socket-fd0",concurrency:"external-socket-activation",messagesPerProcess:"multiple",
      systemCalls:["read","mmap","sendto","setsockopt","shutdown","exit"]},
    verification:{header:"independently-decoded",body:"canonical-reproduction",semanticMachineEquivalence:false}};
}
export function compileNativeLinuxWebSocket(input,name,options={}){
  const plan=_r12g1_prepare(input,name,options),{image,kernelOffsets}=_r12g1_materialize(plan);
  return {image,manifest:_r12g1_receipt(plan,image,kernelOffsets)};
}
export function verifyNativeLinuxWebSocket(input,name,bytes,options={}){
  if(!(bytes instanceof Uint8Array))throw new Error("Expected native WebSocket executable bytes");
  const plan=_r12g1_prepare(input,name,options),{image,kernelOffsets}=_r12g1_materialize(plan);
  if(!image.equals(Buffer.from(bytes)))throw new Error("Native WebSocket executable differs from canonical GS compilation");
  return _r12g1_receipt(plan,image,kernelOffsets);
}

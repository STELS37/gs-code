import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync,readlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import net from "node:net";
import {createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxWebSocket,verifyNativeLinuxWebSocket,nativeWebSocketRuntimeSource} from "../src/native-machine-linux-websocket.mjs";
const example=readFileSync(new URL("../examples/native-websocket.gs",import.meta.url),"utf8"),
  activation="/usr/bin/systemd-socket-activate",linux=process.platform==="linux"&&process.arch==="x64",
  socketAvailable=linux&&existsSync(activation),program=compileNative(nativeWebSocketRuntimeSource()+"\n"+example.replace(/^import\s+std\/[^\n]*\n?/gm,"")),
  key="dGhlIHNhbXBsZSBub25jZQ==",accept=createHash("sha1").update(key+"258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
const packed=data=>{const b=Buffer.alloc(Math.ceil(data.length/4)*4);Buffer.from(data).copy(b);return Array.from({length:b.length/4},(_,i)=>b.readUInt32LE(4*i));};
const byteBuffer=values=>{const b=Buffer.alloc(4*values.length);values.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;};
const model=(name,args)=>runNativeProgram(program,name,args).map(Number);
function request({method="GET",version="HTTP/1.1",fields,extra=""}={}){
  fields??=["Host: localhost","Upgrade: websocket","Connection: Upgrade","Sec-WebSocket-Key: "+key,"Sec-WebSocket-Version: 13"];
  return Buffer.from(`${method} /native ${version}\r\n${fields.join("\r\n")}\r\n${extra}\r\n`);
}
function frame(payload,{opcode=1,fin=true,masked=true,key=0x37fa213d}={}){
  const data=Buffer.from(payload),n=data.length,ext=n<126?0:n<=65535?2:8,head=2+ext+(masked?4:0),b=Buffer.alloc(head+n);
  b[0]=(fin?128:0)|opcode;b[1]=(masked?128:0)|(ext===0?n:ext===2?126:127);
  if(ext===2)b.writeUInt16BE(n,2);if(ext===8)b.writeBigUInt64BE(BigInt(n),2);if(masked)b.writeUInt32LE(key,2+ext);
  for(let i=0;i<n;i++)b[head+i]=data[i]^(masked?(key>>>((i%4)*8))&255:0);
  return b;
}
function decodeFrames(input){
  const frames=[];let at=0;
  while(at<input.length){
    assert.ok(at+2<=input.length,"truncated frame header");const first=input[at++],second=input[at++];
    assert.equal(second&128,0,"server frame is not masked");let n=second&127;
    if(n===126){assert.ok(at+2<=input.length);n=input.readUInt16BE(at);at+=2;}
    else if(n===127){assert.ok(at+8<=input.length);n=Number(input.readBigUInt64BE(at));at+=8;}
    assert.ok(at+n<=input.length,"truncated frame payload");frames.push({opcode:first&15,fin:!!(first&128),payload:input.subarray(at,at+n)});at+=n;
  }
  return frames;
}
function splitResponse(bytes){
  const end=bytes.indexOf("\r\n\r\n");assert.ok(end>=0,"missing HTTP response: "+bytes.toString("hex"));
  return {headers:bytes.subarray(0,end+4).toString(),frames:decodeFrames(bytes.subarray(end+4))};
}
function parsedHeaders(input){
  const state=model("http_request",{s:Array(32+5*input.length).fill(0),input:packed(input),n:input.length});
  return {request:state,input:packed(input)};
}
test("WebSocket admission shares canonical HTTP descriptors and recognizes exact case-insensitive token lists",()=>{
  const base=["Host: localhost","Upgrade: h2c/2, WeBsOcKeT","Connection: keep-alive, UpGrAdE","Sec-WebSocket-Key: "+key,"Sec-WebSocket-Version: 13"];
  for(const fields of [base,[...base,"X-Optional: ignored"],[...base,"Upgrade: other/3"],[...base,"Connection: other"],
    base.map(x=>x.replace("Sec-WebSocket-Key:","sec-websocket-key:")),base.map(x=>x.replace(key,"\t "+key+" \t"))]){
    const data=request({fields}),parsed=parsedHeaders(data),s=model("ws_http_headers",{s:Array(100).fill(99),...parsed});
    assert.equal(s[0],1);assert.equal(data.subarray(s[1],s[1]+s[2]).toString(),key);
  }
  const badCases=[
    [{method:"POST"},400],[{version:"HTTP/1.0"},400],
    [{fields:base.filter(s=>!s.startsWith("Host:"))},400],
    [{fields:base.filter(s=>!s.startsWith("Upgrade:"))},400],
    [{fields:base.map(s=>s.startsWith("Upgrade:")?"Upgrade: websocket/1":s)},400],
    [{fields:base.map(s=>s.startsWith("Connection:")?"Connection: not-upgrade":s)},400],
    [{fields:[...base,"Sec-WebSocket-Key: "+key]},400],
    [{fields:[...base,"Sec-WebSocket-Version: 13"]},400],
    [{fields:base.map(s=>s.replace("Version: 13","Version: 12"))},426],
    [{fields:base.map(s=>s.replace(key,"AAAAAAAAAAAAAAAAAAAAAB=="))},400],
    [{fields:base.map(s=>s.startsWith("Upgrade:")?"Upgrade: websocket/":s)},400],
    [{fields:base.map(s=>s.startsWith("Upgrade:")?"Upgrade: web socket":s)},400]
  ];
  for(const [options,status] of badCases){
    const s=model("ws_http_headers",{s:Array(100).fill(0),...parsedHeaders(request(options))});assert.equal(s[0],status,JSON.stringify(options));assert.equal(s[2],0);
  }
});
test("native WebSocket service is deterministic, independently header-checked and rejects altered code",()=>{
  const options={requestBytes:4096,messageBytes:4096,chunkBytes:1024,responseBytes:8192},
    a=compileNativeLinuxWebSocket(example,"websocket_echo",options);
  assert.deepEqual(verifyNativeLinuxWebSocket(example,"websocket_echo",a.image,options),a.manifest);
  assert.deepEqual(compileNativeLinuxWebSocket(example,"websocket_echo",options).image,a.image);
  assert.equal(a.manifest.runtime.node,false);assert.equal(a.manifest.runtime.libc,false);assert.equal(a.manifest.runtime.dynamicLinker,false);
  assert.equal(a.manifest.runtime.messagesPerProcess,"multiple");
  for(const offset of [0,176,a.manifest.kernelOffsets.receive.offset,a.image.length-1]){
    const changed=Buffer.from(a.image);changed[offset]^=1;
    assert.throws(()=>verifyNativeLinuxWebSocket(example,"websocket_echo",changed,options),/differs/);
  }
  for(const options of [{messageBytes:-1},{chunkBytes:0},{responseBytes:128},{requestBytes:0x7fffffff},{extra:true}])
    assert.throws(()=>compileNativeLinuxWebSocket(example,"websocket_echo",options),/Invalid|exceeds|Unknown/);
  assert.throws(()=>compileNativeLinuxWebSocket(example,"ws_end"),/handler needs/);
});
async function activated(t,{source=example,name="websocket_echo",options={}}={}){
  const dir=mkdtempSync(join(tmpdir(),"gs-websocket-socket-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const reservation=net.createServer();reservation.listen(0,"127.0.0.1");await once(reservation,"listening");
  const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  const settings={requestBytes:8192,messageBytes:131072,chunkBytes:1024,responseBytes:132096,timeoutMs:2000,drainTimeoutMs:50,...options},
    a=compileNativeLinuxWebSocket(source,name,settings),file=join(dir,"socket.elf");writeFileSync(file,a.image,{mode:0o700});
  const child=spawn(activation,["--listen=127.0.0.1:"+port,"--accept","--inetd",file],{detached:true,env:{PATH:""},stdio:["ignore","ignore","pipe"]});
  let log="";child.stderr.on("data",b=>{log+=b;});
  const stop=()=>{try{process.kill(-child.pid,"SIGTERM");}catch{}};t.after(stop);
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("socket activation readiness: "+log)),4000);
    child.once("error",e=>{clearTimeout(timer);reject(e);});child.once("exit",code=>{clearTimeout(timer);reject(Error("activation exit "+code+": "+log));});
    child.stderr.on("data",()=>{if(log.includes("Listening on")){clearTimeout(timer);resolve();}});
  });
  return {port,file,child,log:()=>log};
}
async function raw(port,parts,{pauseBeforeRead=0,partDelay=1,end=true}={}){
  const socket=net.connect({port,host:"127.0.0.1"}),chunks=[];
  socket.setTimeout(6000,()=>socket.destroy(Error("WebSocket native exchange timeout")));
  const result=new Promise((resolve,reject)=>{
    socket.on("data",chunk=>chunks.push(chunk));socket.on("end",()=>resolve(Buffer.concat(chunks)));socket.on("error",reject);
  });
  await once(socket,"connect");
  if(pauseBeforeRead){socket.pause();setTimeout(()=>socket.resume(),pauseBeforeRead).unref();}
  for(const chunk of parts){socket.write(chunk);if(parts.length>1)await delay(partDelay);}
  if(end)socket.end();
  try{return await result;}finally{socket.destroy();}
}
const closePayload=Buffer.from([3,232,98,121,101]),closing=frame(closePayload,{opcode:8});
test("native TCP service handles pipelined upgrades, fragmented UTF-8, Ping/Pong and multiple data messages in one process",{skip:!socketAvailable,timeout:30000},async t=>{
  const server=await activated(t),text=Buffer.from("Native GS 🌍 中文 Русский"),ping=Buffer.from([255,128,0]),
    binary=Buffer.alloc(65536);for(let i=0;i<binary.length;i++)binary[i]=i&255;
  const wire=Buffer.concat([request(),frame(text.subarray(0,11),{fin:false}),frame(ping,{opcode:9}),
    frame(Buffer.from("unsolicited"),{opcode:10}),frame(text.subarray(11),{opcode:0}),frame(binary,{opcode:2}),closing]);
  for(const parts of [[wire],[...Array.from({length:Math.ceil(180/7)},(_,i)=>wire.subarray(i*7,Math.min(180,(i+1)*7))),wire.subarray(180)]]){
    const response=splitResponse(await raw(server.port,parts,{pauseBeforeRead:10}));
    assert.ok(response.headers.startsWith("HTTP/1.1 101 "));assert.ok(response.headers.includes(accept));
    assert.deepEqual(response.frames.map(f=>f.opcode),[10,1,2,8]);
    assert.deepEqual(response.frames.map(f=>f.payload),[ping,text,binary,closePayload]);
  }
});
test("independent standard WebSocket clients exchange Unicode and binary with ELF workers and complete close handshakes",{skip:!socketAvailable,timeout:30000},async t=>{
  const server=await activated(t);
  async function conversation(id){
    const client=new WebSocket(`ws://127.0.0.1:${server.port}/client/${id}`);client.binaryType="arraybuffer";
    const wait=name=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error("WebSocket "+name+" timed out")),5000);
      const error=()=>{clearTimeout(timer);reject(Error("WebSocket client error: "+server.log()));};
      client.addEventListener(name,event=>{clearTimeout(timer);client.removeEventListener("error",error);resolve(event);},{once:true});
      client.addEventListener("error",error,{once:true});
    });
    await wait("open");
    for(const payload of ["GS native: "+id+" 🌍",Buffer.from([id,0,255,128]),"next"]){
      const pending=wait("message");client.send(payload);const reply=await pending;
      if(typeof payload==="string")assert.equal(reply.data,payload);else assert.deepEqual(Buffer.from(reply.data),payload);
    }
    if(id===0){
      const children=readFileSync(`/proc/${server.child.pid}/task/${server.child.pid}/children`,"utf8").trim().split(/\s+/).filter(Boolean);
      assert.ok(children.length>=1);const worker=children.find(pid=>{try{return readlinkSync(`/proc/${pid}/exe`)===server.file;}catch{return false;}});
      assert.ok(worker,"active socket worker is the GS ELF");const maps=readFileSync(`/proc/${worker}/maps`,"utf8");
      assert.doesNotMatch(maps,/libnode|libc\.so|ld-linux/);assert.ok(maps.includes(server.file));
    }
    const pending=wait("close");client.close(1000,"done "+id);const event=await pending;
    assert.equal(event.code,1000);assert.equal(event.reason,"done "+id);assert.equal(event.wasClean,true);
  }
  await Promise.all(Array.from({length:6},(_,i)=>conversation(i)));
});
test("native TCP admission rejects malformed or unsupported upgrades before sending any WebSocket bytes",{skip:!socketAvailable,timeout:30000},async t=>{
  const server=await activated(t),base=["Host: localhost","Upgrade: websocket","Connection: Upgrade","Sec-WebSocket-Key: "+key,"Sec-WebSocket-Version: 13"];
  const cases=[
    [request({method:"POST"}),400],
    [request({fields:base.map(s=>s.replace("Version: 13","Version: 12"))}),426],
    [request({fields:[...base,"Sec-WebSocket-Key: "+key]}),400],
    [request({fields:base.filter(s=>!s.startsWith("Connection:"))}),400],
    [request({fields:base.map(s=>s.startsWith("Upgrade:")?"Upgrade: websocket/1":s)}),400],
    [Buffer.from("GET / HTTP/1.1\r\nHost: localhost\r\nX: "+"a".repeat(9000)),431],
    [Buffer.from("GET / HTTP/1.1\r\nHost: localhost\r\n"),400]
  ];
  for(const [wire,status] of cases){
    const response=await raw(server.port,[wire]);assert.ok(response.toString().startsWith(`HTTP/1.1 ${status} `),response.toString());
    assert.ok(response.toString().includes("Sec-WebSocket-Version: 13\r\n"));assert.ok(response.toString().endsWith("\r\n\r\n"));
    assert.ok(!response.toString().includes("101 Switching"));
  }
});
test("GS application admission observes canonical request data before any upgrade or frame execution",{skip:!socketAvailable,timeout:30000},async t=>{
  const source=example+"\nfn allow_native(request:ints,wire:ints)->int=http1_target_is(request,wire,ints(47,110,97,116,105,118,101))?0:403;",
    options={admission:"allow_native",requestBytes:4096,messageBytes:1024,responseBytes:2048},
    artifact=compileNativeLinuxWebSocket(source,"websocket_echo",options);
  assert.deepEqual(verifyNativeLinuxWebSocket(source,"websocket_echo",artifact.image,options),artifact.manifest);
  const server=await activated(t,{source,options});
  const allowed=splitResponse(await raw(server.port,[Buffer.concat([request(),frame(Buffer.from("accepted")),closing])]));
  assert.deepEqual(allowed.frames.map(f=>f.opcode),[1,8]);assert.equal(allowed.frames[0].payload.toString(),"accepted");
  const denied=await raw(server.port,[Buffer.concat([Buffer.from(request().toString().replace("/native","/other")),frame(Buffer.from("never processed"))])]);
  assert.ok(denied.toString().startsWith("HTTP/1.1 403 "));assert.ok(!denied.toString().includes("101 Switching"));
  assert.throws(()=>compileNativeLinuxWebSocket(example,"websocket_echo",{admission:"unknown"}),/admission needs/);
});

test("native TCP protocol failures produce a close frame and never publish partial invalid application messages",{skip:!socketAvailable,timeout:30000},async t=>{
  const server=await activated(t,{options:{messageBytes:64,responseBytes:512}}),cases=[
    [frame(Buffer.from("no mask"),{masked:false}),1002],
    [frame(Buffer.from([0xed,0xa0,0x80])),1007],
    [frame(Buffer.alloc(65),{opcode:2}),1009],
    [frame(Buffer.from("unexpected"),{opcode:0}),1002],
    [Buffer.from("82ff8000000000000000","hex"),1002],
    [Buffer.from("82ff0000000100000000","hex"),1009],
    [frame(Buffer.from([3,237]),{opcode:8}),1002],
    [Buffer.concat([frame(Buffer.from([0xf0]),{fin:false}),frame(Buffer.from([0x80]),{opcode:0})]),1007]
  ];
  for(const [wire,code] of cases){
    const result=splitResponse(await raw(server.port,[Buffer.concat([request(),wire])]));
    assert.deepEqual(result.frames.map(f=>f.opcode),[8]);assert.equal(result.frames[0].payload.readUInt16BE(),code);
  }
});
test("native socket entry validates callback output, handles caller-selected capacity and times out incomplete handshakes",{skip:!socketAvailable,timeout:30000},async t=>{
  for(const [handler,expected] of [
    ["fn bad(s:ints,event:ints)->ints=ints_set(ints_set(ints_set(s,0,1),1,4294967295),2,4);",1011],
    ["fn bad(s:ints,event:ints)->ints=ws_frame_fail(s,1009);",1009]
  ]){
    const server=await activated(t,{source:handler,name:"bad",options:{messageBytes:256,responseBytes:512}}),
      result=splitResponse(await raw(server.port,[Buffer.concat([request(),frame(Buffer.from("test"))])]));
    assert.equal(result.frames.length,1);assert.equal(result.frames[0].opcode,8);assert.equal(result.frames[0].payload.readUInt16BE(),expected);
  }
  const timed=await activated(t,{options:{timeoutMs:100}}),r=await raw(timed.port,[Buffer.from("GET / HTTP/1.1\r\nHost: localhost\r\n")],{end:false});
  assert.ok(r.toString().startsWith("HTTP/1.1 408 "));
});

test("established WebSockets do not inherit the HTTP handshake idle timeout",{skip:!socketAvailable,timeout:15000},async t=>{
  const server=await activated(t,{options:{timeoutMs:50,idleTimeoutMs:0}}),
    result=splitResponse(await raw(server.port,[request(),Buffer.concat([frame(Buffer.from("still connected")),closing])],{partDelay:200}));
  assert.deepEqual(result.frames.map(f=>f.opcode),[1,8]);assert.equal(result.frames[0].payload.toString(),"still connected");
  const finite=await activated(t,{options:{timeoutMs:1000,idleTimeoutMs:50}}),
    timed=splitResponse(await raw(finite.port,[request()],{end:false}));
  assert.ok(timed.headers.startsWith("HTTP/1.1 101 "));assert.equal(timed.frames.length,0);
});

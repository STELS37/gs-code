import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createServer} from "node:http";
import {once} from "node:events";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
const program=compileNative(readFileSync(new URL("../src/stdlib/websocket.gs",import.meta.url),"utf8"));
const linux=process.platform==="linux"&&process.arch==="x64";
const guid="258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const prefix="HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ";
const bytes=values=>{const b=Buffer.alloc(4*values.length);values.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;};
const packed=value=>{const b=Buffer.alloc(Math.ceil(value.length/4)*4);Buffer.from(value).copy(b);return Array.from({length:b.length/4},(_,i)=>b.readUInt32LE(i*4));};
const reference=key=>createHash("sha1").update(key.trim()+guid).digest("base64");
const expected=(name,key)=>Buffer.from(name==="ws_accept"?reference(key):prefix+reference(key)+"\r\n\r\n");
const compute=(name,key,capacity=name==="ws_accept"?48:97)=>{
  const input=Buffer.from(key),s=runNativeProgram(program,name,{s:Array(capacity).fill(0x12345678),input:packed(input),n:input.length}).map(Number);
  return {s,output:bytes(s).subarray(s[1],s[1]+s[2])};
};
function keys(){
  const result=["dGhlIHNhbXBsZSBub25jZQ==",Buffer.alloc(16).toString("base64"),Buffer.alloc(16,255).toString("base64")];
  let seed=0x1209ab38;
  for(let i=0;i<64;i++){
    const b=Buffer.alloc(16);
    for(let j=0;j<b.length;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;b[j]=seed>>>24;}
    result.push(b.toString("base64"));
  }
  return result;
}
const malformed=[""," ","\t", "A".repeat(24),"A".repeat(21)+"B==", "A".repeat(21)+"_==",
  "A".repeat(21)+"-==","dGhlIHNhbXBsZSBub25jZQ=","dGhlIHNhbXBsZSBub25jZQ===",
  "dGhlIHNhbXBsZSBub25jZQ==\r\n","dGhlIHNh\tbXBsZSBub25jZQ==",Buffer.alloc(15).toString("base64"),Buffer.alloc(17).toString("base64")];
test("GS WebSocket handshake matches RFC 6455 and independent SHA-1/Base64 computation",()=>{
  assert.equal(compute("ws_accept","dGhlIHNhbXBsZSBub25jZQ==").output.toString(),"s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
  for(const key of keys())for(const name of ["ws_accept","ws_upgrade"]){
    for(const input of [key," \t"+key+"\t "]){
      const r=compute(name,input);assert.equal(r.s[0],1);assert.deepEqual(r.output,expected(name,key));
    }
  }
});
test("GS handshake validates nonce encoding, exact geometry and caller-owned capacity without output on failure",()=>{
  for(const key of malformed)for(const name of ["ws_accept","ws_upgrade"]){
    const r=compute(name,key);assert.equal(r.s[0],400,JSON.stringify(key));assert.equal(r.s[2],0);
  }
  for(const [name,capacity] of [["ws_accept",47],["ws_upgrade",96]]){
    const r=compute(name,keys()[0],capacity);assert.equal(r.s[0],1009);assert.equal(r.s[2],0);
  }
  for(const n of [-1,25,4294967296]){
    const s=runNativeProgram(program,"ws_accept",{s:Array(48).fill(0),input:packed(Buffer.from(keys()[0])),n}).map(Number);
    assert.equal(s[0],2001);assert.equal(s[2],0);
  }
});
function fixture(t){const dir=mkdtempSync(join(tmpdir(),"gs-websocket-handshake-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
function executable(dir,name,regionOptions){
  const options={isolate:true,regionOptions},a=compileNativeLinuxExecutable(program,name,options);
  assert.deepEqual(verifyNativeLinuxExecutable(program,name,a.image,options),a.manifest);
  assert.equal(a.manifest.runtime.interpreter,false);assert.equal(a.manifest.runtime.dynamicLinker,false);
  const file=join(dir,name);writeFileSync(file,a.image,{mode:0o700});return file;
}
function input(state,data,scalars,{zeroOwned=false}={}){
  const words=packed(data),header=Buffer.alloc(8*(2+scalars.length));
  [state.length,words.length,...scalars].forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*i));
  return Buffer.concat([header,...(zeroOwned?[]:[bytes(state)]),bytes(words)]);
}
function run(file,data){return spawnSync(file,[],{input:data,env:{PATH:""},timeout:10000,maxBuffer:1024*1024});}
test("freestanding GS handshake emits only verified accept or HTTP upgrade bytes",{skip:!linux},t=>{
  const dir=fixture(t),regionOptions={kind:"u32",zeroOwned:true,outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}};
  for(const name of ["ws_accept","ws_upgrade"]){
    const file=executable(dir,name,regionOptions),capacity=name==="ws_accept"?48:97;
    for(const key of keys().slice(0,20))for(const raw of [key,"\t "+key+" \t"]){
      const b=Buffer.from(raw),r=run(file,input(Array(capacity).fill(0),b,[b.length],{zeroOwned:true}));
      assert.equal(r.status,0,r.error?.message??String(r.signal));assert.deepEqual(r.stdout,expected(name,key));
    }
    for(const key of malformed){
      const b=Buffer.from(key),r=run(file,input(Array(capacity).fill(0),b,[b.length],{zeroOwned:true}));
      assert.equal(r.status,3,key);assert.equal(r.stdout.length,0);
    }
    const b=Buffer.from(keys()[0]),tooSmall=run(file,input(Array(capacity-1).fill(0),b,[b.length],{zeroOwned:true}));
    assert.equal(tooSmall.status,3);assert.equal(tooSmall.stdout.length,0);
    const truncated=run(file,input(Array(capacity).fill(0),b,[b.length],{zeroOwned:true}).subarray(0,-1));
    assert.equal(truncated.status,2);assert.equal(truncated.stdout.length,0);
  }
});
test("standard WebSocket client interoperates with GS-native handshake, receive, reply and closing handshake",{skip:!linux,timeout:30000},async t=>{
  const dir=fixture(t),upgrade=executable(dir,"ws_upgrade",{kind:"u32",zeroOwned:true,
    outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}),
    receiver=executable(dir,"ws_receive",{kind:"u32"}),
    sender=executable(dir,"ws_frame",{kind:"u32",zeroOwned:true,
      outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}});
  const sockets=new Set(),events=[];let failure;
  // This test harness relays TCP only. All upgrade response bytes, frame
  // parsing, UTF-8/message validation and output frames come from ELF.
  const server=createServer();
  t.after(async()=>{for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));});
  server.on("connection",socket=>{sockets.add(socket);socket.once("close",()=>sockets.delete(socket));});
  server.on("upgrade",(request,socket,head)=>{
    let state=Array(64+1024).fill(0);
    const encode=(payload,opcode)=>{
      const r=run(sender,input(Array(8+Math.ceil((payload.length+14)/4)).fill(0),payload,
        [payload.length,opcode,1,0,0],{zeroOwned:true}));
      assert.equal(r.status,0);return r.stdout;
    };
    const consume=data=>{
      try{
        let at=0;
        while(at<data.length){
          const chunk=data.subarray(at),r=run(receiver,input(state,chunk,[chunk.length,0]));assert.equal(r.status,0);
          state=Array.from({length:state.length},(_,i)=>r.stdout.readUInt32LE(4*i));
          assert.ok(state[1]>0);at+=state[1];
          const payload=r.stdout.subarray(state[23],state[23]+state[24]),event=state[0];
          if(event===1||event===2){events.push({event,payload:Buffer.from(payload)});socket.write(encode(payload,event));}
          else if(event===9)socket.write(encode(payload,10));
          else if(event===8){events.push({event,code:state[22]});socket.end(encode(payload,8));return;}
          else assert.ok(event===0||event===10,"unexpected GS event "+event);
        }
      }catch(error){failure=error;socket.destroy(error);}
    };
    socket.on("error",error=>{failure??=error;});socket.on("data",consume);
    try{
      const key=Buffer.from(request.headers["sec-websocket-key"]),r=run(upgrade,input(Array(97).fill(0),key,[key.length],{zeroOwned:true}));
      assert.equal(r.status,0);socket.write(r.stdout);if(head.length)consume(head);
    }catch(error){failure=error;socket.destroy(error);}
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const client=new WebSocket(`ws://127.0.0.1:${server.address().port}/native`);client.binaryType="arraybuffer";
  t.after(()=>{if(client.readyState===WebSocket.OPEN)client.close();});
  const event=name=>new Promise((resolve,reject)=>{
    const done=value=>{client.removeEventListener("error",error);resolve(value);};
    const error=()=>{client.removeEventListener(name,done);reject(failure??new Error("WebSocket client error"));};
    client.addEventListener(name,done,{once:true});client.addEventListener("error",error,{once:true});
  });
  await event("open");
  for(const value of ["GS native Unicode: 中文 Русский 🌍",Buffer.from([0,255,128,192,65])]){
    const pending=event("message");client.send(value);const reply=await pending;
    if(typeof value==="string")assert.equal(reply.data,value);else assert.deepEqual(Buffer.from(reply.data),value);
  }
  const closing=event("close");client.close(1000,"native done");const closed=await closing;
  assert.equal(closed.code,1000);assert.equal(closed.reason,"native done");assert.equal(closed.wasClean,true);
  assert.deepEqual(events.map(e=>e.event),[1,2,8]);assert.equal(events.at(-1).code,1000);assert.equal(failure,undefined);
});

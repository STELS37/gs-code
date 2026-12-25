import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {openNativeResidentExecution} from "../src/native-deployment.mjs";
import {websocketSource,buildWebSocketArtifacts} from "../scripts/legacy-archive/build-native-websocket.mjs";
const program=compileNative(websocketSource()),linux=process.platform==="linux"&&process.arch==="x64";
const packed=bytes=>{const b=Buffer.alloc(Math.ceil(bytes.length/4)*4);Buffer.from(bytes).copy(b);return Array.from({length:b.length/4},(_,i)=>b.readUInt32LE(4*i));};
const bytes=values=>{const b=Buffer.alloc(4*values.length);values.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;};
const model=(name,args)=>runNativeProgram(program,name,args).map(Number);
const payload=s=>bytes(s).subarray(s[1],s[1]+s[2]);
const fresh=()=>Array(128).fill(0);
const frame=b=>Buffer.concat([Buffer.from([0x82,0x80|b.length,0,0,0,0]),b]);
function request(state,input,scalars){
  const header=Buffer.alloc(8*(2+scalars.length));[state.length,input.length,...scalars].forEach((v,i)=>header.writeBigInt64LE(BigInt(v),i*8));
  return Buffer.concat([header,bytes(state),bytes(input)]);
}
test("range operations borrow arbitrary byte-aligned slices and preserve the full original input",()=>{
  const body=Buffer.from("range 🌍 中文"),key="dGhlIHNhbXBsZSBub25jZQ==";
  for(let from=0;from<8;from++){
    const whole=Buffer.concat([Buffer.alloc(from,0xff),body,Buffer.alloc(9,0xee)]),input=packed(whole),before=[...input];
    for(const [entry,extra] of [["ws_frame_range",{masked:1}],["ws_send_range",{role:1}]]){
      const out=model(entry,{s:fresh(),input,from,n:body.length,opcode:1,fin:1,key:0x12345678,...extra});
      assert.equal(out[0],1);const wire=payload(out),rx=model("ws_receive",{s:fresh(),input:packed(wire),n:wire.length,role:0});
      assert.equal(rx[0],1);assert.deepEqual(bytes(rx).subarray(rx[23],rx[23]+rx[24]),body);assert.deepEqual(input,before);
    }
    const raw=Buffer.from("x".repeat(from)+key+"not-part-of-key"),encoded=packed(raw),
      a=model("ws_accept_range",{s:fresh(),input:encoded,from,n:key.length}),
      u=model("ws_upgrade_range",{s:fresh(),input:encoded,from,n:key.length});
    assert.equal(payload(a).toString(),"s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");assert.ok(payload(u).toString().endsWith(payload(a).toString()+"\r\n\r\n"));
  }
  for(const [from,n] of [[-1,3],[1,-1],[400,1],[3,2],[4294967295,1]]){
    for(const entry of ["ws_frame_range","ws_send_range","ws_accept_range","ws_upgrade_range"]){
      const args={s:fresh(),input:[0],from,n};
      if(entry==="ws_frame_range")Object.assign(args,{opcode:2,fin:1,masked:0,key:0});
      if(entry==="ws_send_range")Object.assign(args,{opcode:2,fin:1,role:0,key:0});
      const r=model(entry,args);assert.equal(r[0],2001);assert.equal(r[2],0);
    }
  }
});
test("GS endpoint composes receive and reply directly from a borrowed event arena without host decoding",()=>{
  const body=Buffer.from([0,255,192,128,65]),wire=frame(body),received=model("websocket_endpoint",
    {s:fresh(),input:packed(wire),n:wire.length,operation:1,role:0,opcode:0,fin:0,key:0});
  assert.equal(received[0],2);const before=[...received],reply=model("websocket_endpoint",
    {s:fresh(),input:received,n:0,operation:6,role:0,opcode:0,fin:0,key:0});
  assert.equal(reply[0],1);assert.deepEqual(payload(reply),Buffer.concat([Buffer.from([0x82,body.length]),body]));assert.deepEqual(received,before);
  const forged=[...received];forged[23]=0xffffffff;forged[24]=3;
  const failed=model("websocket_reply",{s:fresh(),input:forged,role:0,key:0});assert.equal(failed[0],2001);assert.equal(failed[2],0);
  assert.equal(model("websocket_reply",{s:fresh(),input:[0],role:0,key:0})[0],2002);
  assert.equal(model("websocket_endpoint",{s:fresh(),input:[],n:0,operation:99,role:0,opcode:0,fin:0,key:0})[0],2001);
});
test("a single resident ELF endpoint performs handshake, receive, direct reply, send and EOF operations",{skip:!linux},async()=>{
  const options={isolate:true,regionOptions:{kind:"u32",resident:{capacityBytes:8192}}},a=compileNativeLinuxExecutable(program,"websocket_endpoint",options);
  assert.deepEqual(verifyNativeLinuxExecutable(program,"websocket_endpoint",a.image,options),a.manifest);
  const worker=openNativeResidentExecution(program,"websocket_endpoint",a.image,{verification:options,env:{PATH:""},timeout:10000});
  const run=async(s,input,n,operation,role=0,opcode=0,fin=0,key=0)=>{
    const result=await worker.run(request(s,input,[n,operation,role,opcode,fin,key]));assert.equal(result.status,0);
    const expected=model("websocket_endpoint",{s,input,n,operation,role,opcode,fin,key});assert.deepEqual(result.stdout,bytes(expected));return expected;
  };
  try{
    const key=Buffer.from("dGhlIHNhbXBsZSBub25jZQ==");assert.equal((await run(fresh(),packed(key),key.length,0))[0],1);
    assert.equal(payload(await run(fresh(),packed(key),key.length,3)).toString(),"s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
    const body=Buffer.from("direct borrowed reply"),wire=frame(body);let rx=fresh();
    for(let i=0;i<wire.length;i++)rx=await run(rx,packed(wire.subarray(i,i+1)),1,1);
    assert.equal(rx[0],2);const tx=await run(fresh(),rx,0,6);assert.deepEqual(payload(tx),Buffer.concat([Buffer.from([0x82,body.length]),body]));
    assert.equal((await run(tx,packed(body),body.length,2,0,1,1))[0],1);
    assert.equal((await run(fresh(),packed(body),body.length,4,1,2,1,0xffffffff))[0],1);
    assert.equal((await run(rx,[],0,5))[0],1006);
    assert.equal((await worker.close()).status,0);
  }finally{await worker.abort();}
});
test("the reproducible bundle contains independently verified native service, worker, accept utility and portable module",{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-websocket-build-"));
  try{
    const options={residentCapacity:8192,socket:{requestBytes:4096,messageBytes:4096,chunkBytes:1024,responseBytes:8192}},
      first=buildWebSocketArtifacts(dir,options),before=readFileSync(join(dir,"manifest.json")),second=buildWebSocketArtifacts(dir,options);
    assert.deepEqual(first,second);assert.deepEqual(readFileSync(join(dir,"manifest.json")),before);
    assert.equal(first.bootstrap.applicationRuntimeRequiresNode,false);assert.equal(first.artifacts.length,4);
    assert.equal(readdirSync(dir).length,5);
    for(const artifact of first.artifacts){
      const data=readFileSync(join(dir,artifact.file));assert.equal(data.length,artifact.bytes);
      assert.equal(createHash("sha256").update(data).digest("hex"),artifact.sha256);
      if(artifact.file.endsWith(".wasm")){
        assert.equal(WebAssembly.validate(data),true);assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(data)),[{module:"env",name:"memory",kind:"memory"}]);
      }
    }
    const key=Buffer.from("dGhlIHNhbXBsZSBub25jZQ=="),header=Buffer.alloc(24);[48,6,24].forEach((v,i)=>header.writeBigUInt64LE(BigInt(v),8*i));
    const r=spawnSync(join(dir,"gs-websocket-accept.elf"),[],{input:Buffer.concat([header,key]),env:{PATH:""},timeout:10000});
    assert.equal(r.status,0);assert.equal(r.stdout.toString(),"s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
    assert.throws(()=>buildWebSocketArtifacts(join(dir,"invalid"),{residentCapacity:10}),/capacity/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

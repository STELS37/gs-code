import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
const program=compileNative(readFileSync(new URL("../src/stdlib/websocket.gs",import.meta.url),"utf8"));
const entries=["ws_receive","ws_frame","ws_send","ws_accept","ws_upgrade"];
const options={fields:[{base:0,stride:4,offset:0,kind:"u32"}],entries,relocatable:true,multiRegion:true};
const compiled=compileNativeRecordBuffer(program,options),module=new WebAssembly.Module(compiled.bytes);
const packed=bytes=>{const b=Buffer.alloc(Math.ceil(bytes.length/4)*4);Buffer.from(bytes).copy(b);return Array.from({length:b.length/4},(_,i)=>b.readUInt32LE(i*4));};
const bytes=values=>{const b=Buffer.alloc(values.length*4);values.forEach((v,i)=>b.writeUInt32LE(Number(v),i*4));return b;};
function engine(){
  const memory=new WebAssembly.Memory({initial:4}),instance=new WebAssembly.Instance(module,{env:{memory}}).exports;
  const invoke=(name,state,payload,scalars,{compare=true,base=128,inputBase=131072}={})=>{
    const data=packed(payload),whole=new Uint8Array(memory.buffer);whole.fill(0xa5);
    new Uint32Array(memory.buffer,base,state.length).set(state);
    new Uint32Array(memory.buffer,inputBase,data.length).set(data);
    const before=Buffer.from(whole),decl=program.functions.find(f=>f.name===name);
    instance[name](state.length,base,data.length,inputBase,...scalars.map(BigInt));
    const result=Array.from(new Uint32Array(memory.buffer,base,state.length)),after=Buffer.from(whole);
    assert.deepEqual(after.subarray(0,base),before.subarray(0,base));
    assert.deepEqual(after.subarray(base+state.length*4),before.subarray(base+state.length*4));
    if(compare){
      const args={s:state,input:data};decl.parameters.slice(2).forEach((p,i)=>args[p.name]=scalars[i]);
      assert.deepEqual(result,runNativeProgram(program,name,args).map(Number));
    }
    return result;
  };
  return {memory,instance,invoke};
}
test("one deterministic WebAssembly artifact exports the GS WebSocket stack and imports no host functions",()=>{
  assert.equal(WebAssembly.validate(compiled.bytes),true);
  assert.deepEqual(compiled.bytes,compileNativeRecordBuffer(program,options).bytes);
  assert.deepEqual(WebAssembly.Module.imports(module),[{module:"env",name:"memory",kind:"memory"}]);
  assert.deepEqual(WebAssembly.Module.exports(module).map(x=>x.name),entries);
  const {invoke}=engine();
  for(const key of ["dGhlIHNhbXBsZSBub25jZQ==",Buffer.alloc(16).toString("base64"),Buffer.alloc(16,255).toString("base64")]){
    const data=Buffer.from(key),expected=createHash("sha1").update(key+"258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64"),
      r=invoke("ws_accept",Array(48).fill(0),data,[data.length]);
    assert.equal(bytes(r).subarray(r[1],r[1]+r[2]).toString(),expected);
    const upgrade=invoke("ws_upgrade",Array(97).fill(0),data,[data.length],{base:1024,inputBase:196608});
    assert.equal(upgrade[0],1);assert.ok(bytes(upgrade).subarray(upgrade[1],upgrade[1]+upgrade[2]).toString().endsWith(expected+"\r\n\r\n"));
  }
});
test("portable GS WebSocket state agrees with canonical semantics through fragmented text, controls and malformed data",()=>{
  const {invoke}=engine(),text=Buffer.from("Portable GS 🌍 中文"),ping=Buffer.from([255,128,0]);
  for(const role of [0,1])for(let cut=0;cut<=text.length;cut++){
    let tx=Array(80).fill(0),rx=Array(128).fill(0);const events=[];
    for(const [data,opcode,fin] of [[text.subarray(0,cut),1,0],[ping,9,1],[text.subarray(cut),0,1]]){
      tx=invoke("ws_send",tx,data,[data.length,opcode,fin,role,0x89abcdef]);assert.equal(tx[0],1);
      const wire=bytes(tx).subarray(tx[1],tx[1]+tx[2]);
      for(let i=0;i<wire.length;i+=2){
        const chunk=wire.subarray(i,i+2);rx=invoke("ws_receive",rx,chunk,[chunk.length,1-role]);
        if(rx[0])events.push({type:rx[0],data:bytes(rx).subarray(rx[23],rx[23]+rx[24])});
      }
    }
    assert.deepEqual(events.map(e=>e.type),[9,1]);assert.deepEqual(events[0].data,ping);assert.deepEqual(events[1].data,text);
  }
  for(const raw of ["c100","8300","810180","817e007d","827f8000000000000000"]){
    const wire=Buffer.from(raw,"hex"),r=invoke("ws_receive",Array(80).fill(0),wire,[wire.length,1]);
    assert.ok(r[0]>=1000);assert.equal(r[24],0);
  }
});
test("portable GS handles 64-bit length frames and traps aliased or out-of-bounds regions before modification",()=>{
  const {memory,instance,invoke}=engine(),payload=Buffer.alloc(65536);
  for(let i=0;i<payload.length;i++)payload[i]=(i*17+3)&255;
  const encoded=invoke("ws_frame",Array(8+Math.ceil((payload.length+14)/4)).fill(0),payload,
    [payload.length,2,1,1,0x12345678],{compare:false}),wire=bytes(encoded).subarray(encoded[1],encoded[1]+encoded[2]);
  assert.equal(wire[1],255);assert.equal(wire.readBigUInt64BE(2),65536n);
  const decoded=invoke("ws_receive",Array(64+payload.length/4).fill(0),wire,[wire.length,0],{compare:false});
  assert.equal(decoded[0],2);assert.deepEqual(bytes(decoded).subarray(decoded[23],decoded[23]+decoded[24]),payload);
  const all=new Uint8Array(memory.buffer);all.fill(0x77);const before=Buffer.from(all);
  for(const args of [
    [100,0,6,0,24n],[100,0,6,4,24n],[100,memory.buffer.byteLength-4,6,0,24n],
    [100,0,6,0xfffffffc,24n],[0xffffffff,0,6,400,24n],[100,0,6,400,9007199254740992n]
  ]){
    assert.throws(()=>instance.ws_accept(...args),WebAssembly.RuntimeError);
    assert.deepEqual(Buffer.from(all),before);
  }
});

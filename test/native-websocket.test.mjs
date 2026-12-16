import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
const program=compileNative(readFileSync(new URL("../src/stdlib/websocket.gs",import.meta.url),"utf8"));
const linux=process.platform==="linux"&&process.arch==="x64";
const workspace=n=>Array(64+Math.ceil(n/4)).fill(0);
const words=bytes=>{
  const b=Buffer.alloc(Math.ceil(bytes.length/4)*4);Buffer.from(bytes).copy(b);
  return Array.from({length:b.length/4},(_,i)=>b.readUInt32LE(i*4));
};
const buffer=values=>{
  const b=Buffer.alloc(values.length*4);values.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;
};
const model=(entry,args)=>runNativeProgram(program,entry,args).map(Number);
const receive=(state,bytes,role=0)=>model("ws_receive",{s:state,input:words(bytes),n:bytes.length,role});
const observed=s=>({event:s[0],consumed:s[1],code:s[22],payload:buffer(s).subarray(s[23],s[23]+s[24])});
// Independent byte-level reference writer. It does not call GS helpers.
function frame(payload,{opcode=1,fin=true,masked=true,key=0x37fa213d,lengthBytes}={}){
  const data=Buffer.from(payload),extra=lengthBytes??(data.length<126?0:data.length<=65535?2:8),
    head=Buffer.alloc(2+extra+(masked?4:0));
  head[0]=(fin?128:0)|opcode;head[1]=(masked?128:0)|(extra===0?data.length:extra===2?126:127);
  if(extra===2)head.writeUInt16BE(data.length,2);
  if(extra===8)head.writeBigUInt64BE(BigInt(data.length),2);
  if(masked)head.writeUInt32LE(key,2+extra);
  const body=Buffer.from(data);
  if(masked)for(let i=0;i<body.length;i++)body[i]^=(key>>>((i%4)*8))&255;
  return Buffer.concat([head,body]);
}
function consume(chunks,{role=0,capacity=1024,run=receive,state=workspace(capacity)}={}){
  const events=[];
  for(const chunk of chunks){
    let offset=0;
    while(offset<chunk.length){
      const input=chunk.subarray(offset);state=run(state,input,role);
      const e=observed(state);assert.ok(e.consumed>=0&&e.consumed<=input.length);
      offset+=e.consumed;
      if(e.event){
        events.push({...e,payload:Buffer.from(e.payload)});
        if(e.event===8||e.event>=1000)return {state,events,remaining:chunk.subarray(offset)};
      }
      assert.ok(e.consumed>0,"nonterminal input must make progress");
    }
  }
  return {state,events};
}
function chunksAt(bytes,cut){return [bytes.subarray(0,cut),bytes.subarray(cut)];}
const payloads=[Buffer.alloc(0),Buffer.from("Hello"),Buffer.from("Русский 中文 العربية 🌍\0"),Buffer.from("a".repeat(126)),Buffer.from("b".repeat(255))];
test("GS WebSocket receives RFC vectors, both roles and every single split boundary",()=>{
  const known=Buffer.from("818537fa213d7f9f4d5158","hex");
  assert.equal(observed(receive(workspace(16),known)).payload.toString(),"Hello");
  for(const role of [0,1])for(const payload of payloads){
    const wire=frame(payload,{masked:role===0});
    for(let cut=0;cut<=wire.length;cut++){
      const {events}=consume(chunksAt(wire,cut),{role,capacity:payload.length});
      assert.equal(events.length,1);assert.equal(events[0].event,1);assert.deepEqual(events[0].payload,payload);
    }
  }
});
test("GS WebSocket reassembles text across UTF-8 and frame boundaries while preserving interleaved controls",()=>{
  const text=Buffer.from("A🌍中文Z"),ping=Buffer.from([0,255,128,65]),pong=Buffer.from("ok");
  for(let i=0;i<=text.length;i++){
    const wire=Buffer.concat([frame(text.subarray(0,i),{fin:false}),frame(ping,{opcode:9}),
      frame(pong,{opcode:10}),frame(text.subarray(i),{opcode:0})]);
    for(const split of [1,2,3,7,wire.length]){
      const chunks=[];for(let k=0;k<wire.length;k+=split)chunks.push(wire.subarray(k,k+split));
      const {events}=consume(chunks,{capacity:text.length});
      assert.deepEqual(events.map(e=>e.event),[9,10,1]);
      assert.deepEqual(events.map(e=>e.payload),[ping,pong,text]);
    }
  }
});
test("GS WebSocket stops at one observable event and preserves pipelined input and message ownership",()=>{
  const messages=[Buffer.from("one"),Buffer.from([0,255,128,192]),Buffer.from("three")];
  const wire=Buffer.concat(messages.map((b,i)=>frame(b,{opcode:i===1?2:1})));
  const {events}=consume([wire],{capacity:16});
  assert.deepEqual(events.map(e=>e.event),[1,2,1]);assert.deepEqual(events.map(e=>e.payload),messages);
  assert.equal(events[0].consumed,9);assert.equal(events[1].consumed,10);assert.equal(events[2].consumed,11);
  const p=frame(Buffer.alloc(125,255),{opcode:9});
  const control=consume([p],{capacity:0});assert.equal(control.events[0].event,9);assert.equal(control.events[0].payload.length,125);
  const exact=receive(workspace(4),frame(Buffer.alloc(4,65)));assert.equal(exact[0],1);
  const full=receive(workspace(4),frame(Buffer.alloc(5,65)));assert.equal(full[0],1009);assert.equal(full[24],0);
  const fragmented=consume([Buffer.concat([frame(Buffer.alloc(3,65),{fin:false}),frame(Buffer.alloc(2,65),{opcode:0})])],{capacity:4});
  assert.equal(fragmented.events[0].event,1009);
});
test("GS WebSocket rejects reserved bits, opcodes, wrong masking and invalid fragmentation",()=>{
  const invalid=[];
  for(const bit of [16,32,64]){const b=frame(Buffer.alloc(0));b[0]|=bit;invalid.push(b);}
  for(const opcode of [3,4,5,6,7,11,12,13,14,15])invalid.push(frame(Buffer.alloc(0),{opcode}));
  invalid.push(frame(Buffer.alloc(0),{opcode:0}),frame(Buffer.alloc(0),{masked:false}));
  for(const opcode of [8,9,10]){
    invalid.push(frame(Buffer.alloc(0),{opcode,fin:false}),frame(Buffer.alloc(126),{opcode}));
  }
  invalid.push(Buffer.concat([frame(Buffer.from("a"),{fin:false}),frame(Buffer.from("b"))]));
  for(const wire of invalid){
    const {events}=consume([wire]);assert.equal(events.at(-1).event,1002,wire.toString("hex"));
    assert.equal(events.at(-1).payload.length,0);
  }
  assert.equal(receive(workspace(8),frame(Buffer.alloc(0)),1)[0],1002);
});
test("GS WebSocket validates minimal network lengths and rejects oversized frames before payload allocation",()=>{
  for(const [length,extra] of [[0,2],[125,2],[0,8],[125,8],[126,8],[65535,8]]){
    const wire=frame(Buffer.alloc(length),{opcode:2,lengthBytes:extra});
    const r=receive(workspace(4),wire.subarray(0,2+extra));assert.equal(r[0],1002,`${length}/${extra}`);
  }
  const high=Buffer.from("82ff8000000000000000","hex");assert.equal(receive(workspace(4),high)[0],1002);
  for(const length of [4294967296n,9223372036854775807n]){
    const wire=Buffer.alloc(10);wire[0]=0x82;wire[1]=0xff;wire.writeBigUInt64BE(length,2);
    const r=receive(workspace(4),wire);assert.equal(r[0],1009);assert.equal(r[1],10);assert.equal(r[24],0);
  }
  const length65536=Buffer.from("82ff0000000000010000","hex");
  assert.equal(receive(workspace(4),length65536)[0],1009);
});
test("GS WebSocket UTF-8 acceptance agrees with an independent strict decoder",()=>{
  const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
  const malformed=[[0xc0,0x80],[0xc1,0xbf],[0xe0,0x80,0x80],[0xed,0xa0,0x80],[0xf0,0x80,0x80,0x80],
    [0xf4,0x90,0x80,0x80],[0xf5,0x80,0x80,0x80],[0xe2,0x82],[0xf0,0x90,0x80],[0xe2,0x28,0xa1]];
  const samples=[...Array.from({length:256},(_,i)=>[i]),...malformed,
    [0xc2,0x80],[0xdf,0xbf],[0xe0,0xa0,0x80],[0xed,0x9f,0xbf],[0xee,0x80,0x80],[0xf0,0x90,0x80,0x80],[0xf4,0x8f,0xbf,0xbf]];
  let seed=0x12345678;const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let i=0;i<300;i++)samples.push(Array.from({length:next()%13},()=>next()>>>24));
  for(const sample of samples){
    const bytes=Buffer.from(sample);let valid=true;try{decoder.decode(bytes);}catch{valid=false;}
    const r=receive(workspace(bytes.length),frame(bytes));assert.equal(r[0],valid?1:1007,bytes.toString("hex"));
    assert.equal(receive(workspace(bytes.length),frame(bytes,{opcode:2}))[0],2);
  }
  for(const sample of malformed)for(let cut=0;cut<=sample.length;cut++){
    const b=Buffer.from(sample),wire=Buffer.concat([frame(b.subarray(0,cut),{fin:false}),frame(b.subarray(cut),{opcode:0})]);
    assert.equal(consume([wire]).events.at(-1).event,1007);
  }
});
test("GS WebSocket close frames retain the reason and do not consume following messages",()=>{
  for(const code of [1000,1001,1002,1003,1007,1008,1009,1010,1011,1012,1013,1014,3000,3999,4000,4999]){
    const reason=Buffer.from("до встречи 🌍"),body=Buffer.alloc(2+reason.length);body.writeUInt16BE(code);reason.copy(body,2);
    const first=frame(body,{opcode:8}),wire=Buffer.concat([first,frame(Buffer.from("ignored"))]);
    const r=receive(workspace(1),wire);assert.equal(r[0],8);assert.equal(r[1],first.length);assert.equal(r[22],code);
    assert.deepEqual(observed(r).payload,body);assert.equal(receive(r,wire)[0],8);assert.equal(receive(r,wire)[1],0);
  }
  for(const code of [0,999,1004,1005,1006,1015,1016,2999,5000,65535]){
    const body=Buffer.alloc(2);body.writeUInt16BE(code);assert.equal(receive(workspace(0),frame(body,{opcode:8}))[0],1002);
  }
  assert.equal(receive(workspace(0),frame(Buffer.from([1]),{opcode:8}))[0],1002);
  for(const bytes of [[3,232,0xc2],[3,232,0xed,0xa0,0x80]])
    assert.equal(receive(workspace(0),frame(Buffer.from(bytes),{opcode:8}))[0],1007);
  assert.equal(receive(workspace(0),frame(Buffer.alloc(0),{opcode:8}))[0],8);
  const partial=receive(workspace(8),frame(Buffer.from("x")).subarray(0,3));
  assert.equal(model("ws_end",{s:partial})[0],1006);
  const closed=receive(workspace(0),frame(Buffer.alloc(0),{opcode:8}));assert.equal(model("ws_end",{s:closed})[0],8);
});
test("GS WebSocket checks call geometry, pins receive role and keeps failures terminal",()=>{
  assert.equal(model("ws_receive",{s:workspace(4),input:[],n:1,role:0})[0],2001);
  assert.equal(model("ws_receive",{s:workspace(4),input:[],n:-1,role:0})[0],2001);
  assert.equal(model("ws_receive",{s:workspace(4),input:[],n:0,role:2})[0],2001);
  assert.equal(model("ws_receive",{s:Array(63).fill(0),input:[],n:0,role:0})[0],2001);
  const state=receive(workspace(4),Buffer.from([0x81]));assert.equal(receive(state,Buffer.alloc(0),1)[0],2002);
  const bad=workspace(4);bad[31]=1;assert.equal(receive(bad,Buffer.alloc(0))[0],2002);
  const failed=receive(workspace(4),frame(Buffer.alloc(0),{opcode:3}));
  const r=receive(failed,frame(Buffer.from("ok")));assert.equal(r[0],1002);assert.equal(r[1],0);assert.equal(r[24],0);
});
test("GS WebSocket frame writer matches independent canonical bytes for both mask modes",()=>{
  for(const payload of payloads)for(const masked of [0,1])for(const key of [0,0x37fa213d,0xffffffff]){
    const s=Array(8+Math.ceil((payload.length+14)/4)).fill(0xeeeeeeee),
      r=model("ws_frame",{s,input:words(payload),n:payload.length,opcode:1,fin:1,masked,key});
    assert.equal(r[0],1);assert.equal(r[1],32);
    assert.deepEqual(buffer(r).subarray(r[1],r[1]+r[2]),frame(payload,{masked:!!masked,key}));
  }
  for(const [data,opcode,fin,expected] of [[Buffer.alloc(126),9,1,1002],[Buffer.alloc(0),9,0,1002],
    [Buffer.from([0xc2]),1,1,1007],[Buffer.from([3,237]),8,1,1002],[Buffer.from([3,232,0xc2]),8,1,1007]]){
    const r=model("ws_frame",{s:Array(64).fill(0),input:words(data),n:data.length,opcode,fin,masked:0,key:0});
    assert.equal(r[0],expected);assert.equal(r[2],0);
  }
  assert.equal(model("ws_frame",{s:Array(8).fill(0),input:[],n:0,opcode:1,fin:1,masked:0,key:0})[0],1009);
});
function request(state,bytes,scalars){
  const input=words(bytes),header=Buffer.alloc(8*(2+scalars.length));
  [state.length,input.length,...scalars].forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*i));
  return Buffer.concat([header,buffer(state),buffer(input)]);
}
test("freestanding native WebSocket receiver and writer reproduce GS without Node or a dynamic linker",{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-websocket-"));
  try{
    const options={isolate:true,regionOptions:{kind:"u32"}},artifacts={};
    for(const name of ["ws_receive","ws_frame"]){
      const a=compileNativeLinuxExecutable(program,name,options);
      assert.deepEqual(verifyNativeLinuxExecutable(program,name,a.image,options),a.manifest);
      assert.equal(a.manifest.runtime.interpreter,false);assert.equal(a.manifest.runtime.dynamicLinker,false);
      const file=join(dir,name);writeFileSync(file,a.image,{mode:0o700});artifacts[name]={...a,file};
    }
    let calls=0;
    const launch=(name,state,bytes,scalars)=>{
      const input=request(state,bytes,scalars),r=spawnSync(artifacts[name].file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:1024*1024});
      assert.equal(r.status,0,r.error?.message??String(r.signal));assert.equal(r.stdout.length,4*state.length);calls++;
      return Array.from({length:state.length},(_,i)=>r.stdout.readUInt32LE(4*i));
    };
    const run=(state,bytes,role)=>{
      const r=launch("ws_receive",state,bytes,[bytes.length,role]);assert.deepEqual(r,receive(state,bytes,role));return r;
    };
    const text=Buffer.from("Native GS 🌍"),wire=Buffer.concat([frame(text.subarray(0,11),{fin:false}),
      frame(Buffer.from("ping"),{opcode:9}),frame(text.subarray(11),{opcode:0}),frame(Buffer.from([0,255,128]),{opcode:2})]);
    for(const split of [1,3,7,wire.length]){
      const chunks=[];for(let i=0;i<wire.length;i+=split)chunks.push(wire.subarray(i,i+split));
      assert.deepEqual(consume(chunks,{run,capacity:64}).events.map(e=>e.event),[9,1,2]);
    }
    for(const role of [0,1])for(const payload of payloads){
      const masked=1-role,key=0xfedcba98,s=Array(8+Math.ceil((payload.length+14)/4)).fill(0),
        r=launch("ws_frame",s,payload,[payload.length,1,1,masked,key]);
      assert.deepEqual(r,model("ws_frame",{s,input:words(payload),n:payload.length,opcode:1,fin:1,masked,key}));
      assert.deepEqual(buffer(r).subarray(r[1],r[1]+r[2]),frame(payload,{masked:!!masked,key}));
      const received=run(workspace(payload.length),buffer(r).subarray(r[1],r[1]+r[2]),role);
      assert.equal(received[0],1);assert.deepEqual(observed(received).payload,payload);
    }
    for(const bytes of [Buffer.from("82ff8000000000000000","hex"),Buffer.from("82ff0000000100000000","hex"),
      frame(Buffer.from([0xed,0xa0,0x80])),frame(Buffer.from([3,237]),{opcode:8}),frame(Buffer.alloc(0),{opcode:3})])
      assert.ok(run(workspace(16),bytes,0)[0]>=1000);
    // A 64-bit wire length is admitted when the caller supplies its storage.
    const large=Buffer.alloc(65536);for(let i=0;i<large.length;i++)large[i]=i&255;
    const s=workspace(large.length),r=launch("ws_receive",s,frame(large,{opcode:2}),[large.length+14,0]);
    assert.equal(r[0],2);assert.deepEqual(observed(r).payload,large);
    const out=launch("ws_frame",Array(8+Math.ceil((large.length+14)/4)).fill(0),large,[large.length,2,1,1,0xffffffff]);
    assert.deepEqual(buffer(out).subarray(out[1],out[1]+out[2]),frame(large,{opcode:2,key:0xffffffff}));
    assert.ok(calls>90);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

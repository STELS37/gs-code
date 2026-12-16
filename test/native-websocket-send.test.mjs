import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {openNativeResidentExecution} from "../src/native-deployment.mjs";
const program=compileNative(readFileSync(new URL("../src/stdlib/websocket.gs",import.meta.url),"utf8"));
const linux=process.platform==="linux"&&process.arch==="x64";
const bytes=values=>{const b=Buffer.alloc(4*values.length);values.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;};
const words=value=>{const b=Buffer.alloc(Math.ceil(value.length/4)*4);Buffer.from(value).copy(b);return Array.from({length:b.length/4},(_,i)=>b.readUInt32LE(i*4));};
const model=(name,args)=>runNativeProgram(program,name,args).map(Number);
const send=(s,payload,{opcode=1,fin=1,role=0,key=0}={})=>model("ws_send",{s,input:words(payload),n:payload.length,opcode,fin,role,key});
const context=s=>s.slice(8,13);
const output=s=>bytes(s).subarray(s[1],s[1]+s[2]);
const fresh=(capacity=256)=>Array(16+Math.ceil(capacity/4)).fill(0);
function frame(data,opcode,fin,role,key){
  const n=data.length,extra=n<126?0:n<=65535?2:8,b=Buffer.alloc(2+extra+4*role+n);
  b[0]=128*fin+opcode;b[1]=128*role+(extra===0?n:extra===2?126:127);
  if(extra===2)b.writeUInt16BE(n,2);if(extra===8)b.writeBigUInt64BE(BigInt(n),2);
  if(role)b.writeUInt32LE(key,2+extra);
  for(let i=0;i<n;i++)b[2+extra+4*role+i]=data[i]^(role?(key>>>((i%4)*8))&255:0);
  return b;
}
function sequence(text,cut,role){
  return [
    {data:text.subarray(0,cut),opcode:1,fin:0,role,key:0x12345678},
    {data:Buffer.from([0,255,128]),opcode:9,fin:1,role,key:0x98abcdef},
    {data:Buffer.from("ack"),opcode:10,fin:1,role,key:0x87654321},
    {data:text.subarray(cut),opcode:0,fin:1,role,key:0xffffffff},
    {data:Buffer.from([255,0,192]),opcode:2,fin:1,role,key:0},
    {data:Buffer.from([3,232,98,121,101]),opcode:8,fin:1,role,key:0x9abcdef0}
  ];
}
test("stateful GS sends arbitrary UTF-8 fragments and interleaved controls without buffering the full message",()=>{
  const text=Buffer.from("Native sender 🌍 Русский 中文");
  for(const role of [0,1])for(let cut=0;cut<=text.length;cut++){
    let s=fresh(),r=Array(64+64).fill(0);const events=[];
    for(const {data,...options} of sequence(text,cut,role)){
      s=send(s,data,options);assert.equal(s[0],1);assert.equal(s[1],64);
      const b=output(s);assert.deepEqual(b,frame(data,options.opcode,options.fin,role,options.key));
      r=model("ws_receive",{s:r,input:words(b),n:b.length,role:1-role});
      if(r[0])events.push({event:r[0],data:bytes(r).subarray(r[23],r[23]+r[24])});
    }
    assert.deepEqual(events.map(e=>e.event),[9,10,1,2,8]);assert.deepEqual(events[2].data,text);
    assert.equal(s[10],0);assert.equal(s[11],0);assert.equal(s[12],1);
  }
});
test("send failure is transactional for UTF-8, fragmentation and capacity retries",()=>{
  let s=fresh(12);
  s=send(s,Buffer.from([0xf0]),{fin:0});assert.equal(s[0],1);assert.equal(s[10],1);assert.notEqual(s[11],0);
  const admitted=context(s);
  for(const [payload,options,error] of [
    [Buffer.from([0x80]),{opcode:0,fin:1},1007],
    [Buffer.from([0x90]),{opcode:0,fin:1},1007],
    [Buffer.from("new message"),{opcode:1,fin:1},1002],
    [Buffer.alloc(20),{opcode:9,fin:1},1009],
    [Buffer.alloc(0),{opcode:9,fin:0},1002]
  ]){
    const rejected=send(s,payload,options);assert.equal(rejected[0],error);assert.equal(rejected[2],0);
    assert.deepEqual(context(rejected),admitted);s=rejected;
  }
  const completed=send(s,Buffer.from([0x9f,0x8c,0x8d]),{opcode:0,fin:1});
  assert.equal(completed[0],1);assert.equal(completed[10],0);assert.equal(completed[11],0);
  const large=Buffer.alloc(30,65),small=send(completed,large);
  assert.equal(small[0],1009);assert.deepEqual(context(small),context(completed));
  const grown=[...small,...Array(16).fill(0)],retry=send(grown,large);
  assert.equal(retry[0],1);assert.deepEqual(output(retry),frame(large,1,1,0,0));
});
test("sender pins its role, validates control closes and rejects data after closing",()=>{
  const s=send(fresh(),Buffer.from([0xff]),{opcode:2,role:1,key:7});
  assert.equal(send(s,Buffer.alloc(0),{opcode:9,role:0})[0],2002);
  assert.equal(send(fresh(),Buffer.alloc(0),{opcode:0})[0],1002);
  const malformed=fresh();malformed[8]=123;assert.equal(send(malformed,Buffer.alloc(0))[0],2002);
  for(const payload of [Buffer.from([1]),Buffer.from([3,237]),Buffer.from([3,232,0xc2])]){
    const rejected=send(s,payload,{opcode:8,role:1});assert.ok([1002,1007].includes(rejected[0]));assert.deepEqual(context(rejected),context(s));
  }
  const closed=send(s,Buffer.from([3,232]),{opcode:8,role:1});assert.equal(closed[0],1);assert.equal(closed[12],1);
  assert.equal(send(closed,Buffer.from("after close"),{role:1})[0],1002);
  assert.equal(send(closed,Buffer.alloc(0),{opcode:8,role:1})[0],1002);
  assert.equal(send(closed,Buffer.from("pong"),{opcode:10,role:1})[0],1);
});
function request(state,payload,scalars){
  const data=words(payload),header=Buffer.alloc(8*(2+scalars.length));
  [state.length,data.length,...scalars].forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*i));
  return Buffer.concat([header,bytes(state),bytes(data)]);
}
test("one verified resident native sender and receiver execute repeated conversations and recover from rejected sends",{skip:!linux},async()=>{
  const verification={isolate:true,regionOptions:{kind:"u32",resident:{capacityBytes:8192}}};
  const sessions=[];
  try{
    for(const name of ["ws_send","ws_receive"]){
      const a=compileNativeLinuxExecutable(program,name,verification);
      assert.deepEqual(verifyNativeLinuxExecutable(program,name,a.image,verification),a.manifest);
      assert.ok(a.manifest.responseFrame);assert.equal(a.manifest.runtime.interpreter,false);
      sessions.push(openNativeResidentExecution(program,name,a.image,{verification,env:{PATH:""},timeout:10000}));
    }
    const [sender,receiver]=sessions;let calls=0;
    for(let trial=0;trial<12;trial++){
      const role=trial%2,text=Buffer.from("Resident GS 🌍 中文 #"+trial),steps=sequence(text,trial%text.length,role);
      let s=fresh(),r=Array(64+256).fill(0);
      for(const {data,...options} of steps){
        const result=await sender.run(request(s,data,[data.length,options.opcode,options.fin,role,options.key]));
        assert.equal(result.status,0);calls++;
        const expected=send(s,data,options);assert.deepEqual(result.stdout,bytes(expected));s=expected;
        const wire=output(s);
        for(let at=0;at<wire.length;at+=3){
          const chunk=wire.subarray(at,at+3),q=await receiver.run(request(r,chunk,[chunk.length,1-role]));
          assert.equal(q.status,0);calls++;
          r=model("ws_receive",{s:r,input:words(chunk),n:chunk.length,role:1-role});assert.deepEqual(q.stdout,bytes(r));
        }
      }
      assert.equal(r[0],8);assert.equal(r[22],1000);
      const rejected=await sender.run(request(s,Buffer.from("late"),[4,1,1,role,0]));
      assert.equal(rejected.status,0);assert.equal(rejected.stdout.readUInt32LE(),1002);
      const pong=await sender.run(request(s,Buffer.from("pong"),[4,10,1,role,0]));
      assert.equal(pong.status,0);assert.equal(pong.stdout.readUInt32LE(),1);
    }
    assert.ok(calls>300);
    for(const session of sessions)assert.equal((await session.close()).status,0);
  }finally{await Promise.all(sessions.map(session=>session.abort()));}
});

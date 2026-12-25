import test from "node:test";
import assert from "node:assert/strict";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {runNativeProgram} from "../src/native-language.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {postgresProgram as program,postgresExampleProgram,postgresTargets,compilePostgresTarget} from "../scripts/legacy-archive/build-native-postgres.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const u16=v=>{const b=Buffer.alloc(2);b.writeUInt16BE(v);return b;};
const u32=v=>{const b=Buffer.alloc(4);b.writeUInt32BE(Number(BigInt(v)&0xffffffffn));return b;};
const cstr=value=>Buffer.concat([Buffer.from(value),Buffer.from([0])]);
const strings=(...values)=>Buffer.concat(values.map(cstr));
const message=(tag,...parts)=>{const body=Buffer.concat(parts);return Buffer.concat([Buffer.from(tag),u32(body.length+4),body]);};
function packed(input){const b=Buffer.alloc(Math.ceil(input.length/4)*4);Buffer.from(input).copy(b);return Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(4*i)));}
function unpack(words){const b=Buffer.alloc(4*words.length);words.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;}
function stateResult(words,input=Buffer.alloc(0)){
  const h=words.slice(0,32).map(Number),status=h[0],descriptors=[];
  if(status===1)for(let i=0;i<h[11];i++){
    const d=words.slice(32+10*i,42+10*i).map(Number);
    descriptors.push({kind:d[0],start:d[1],length:d[2],flag:d[3],table:d[4],attribute:d[5],oid:d[6],size:d[7],modifier:d[8],format:d[9],bytes:input.subarray(d[1],d[1]+d[2])});
  }
  return {words,h,status,descriptors,output:status===1?unpack(words).subarray(h[1],h[1]+h[2]):Buffer.alloc(0)};
}
function encode(input,operation,meta=[],arg=0,{capacity=512,n=input.length,fill=0}={}){
  return stateResult(runNativeProgram(program,"pg_encode",{s:Array(capacity).fill(BigInt(fill)),input:packed(input),meta:meta.map(BigInt),n:BigInt(n),operation:BigInt(operation),arg:BigInt(arg)}));
}
function decode(input,{capacity=512,n=input.length,start=0,fill=0}={}){
  return stateResult(runNativeProgram(program,"pg_decode",{s:Array(capacity).fill(BigInt(fill)),input:packed(input),n:BigInt(n),start:BigInt(start)}),input);
}
function row(values){return message("D",u16(values.length),...values.map(v=>v===null?u32(-1):Buffer.concat([u32(v.length),v])));}
function description(columns){return message("T",u16(columns.length),...columns.map(c=>Buffer.concat([cstr(c.name),u32(c.table??0),u16(c.attribute??0),u32(c.oid),u16(c.size??65535),u32(c.modifier??-1),u16(c.format??0)])));}
function encoderCases(){
  const startup=strings("user","postgres","database","postgres","client_encoding","UTF8");
  const name=Buffer.from("named"),sql=Buffer.from("SELECT $1::int4, $2::text"),portal=Buffer.from("portal");
  const values=[Buffer.from("hello"),null,Buffer.alloc(0),Buffer.from([0,255,1])],formats=[0,0,1,1];
  const bindInput=Buffer.concat([portal,name,...values.filter(v=>v!==null)]);
  const bindMeta=[portal.length,name.length,values.length,2,...values.flatMap((v,i)=>[v===null?0xffffffff:v.length,formats[i]]),0,1];
  const bindExpected=message("B",cstr(portal),cstr(name),u16(4),...formats.map(u16),u16(4),...values.map(v=>v===null?u32(-1):Buffer.concat([u32(v.length),v])),u16(2),u16(0),u16(1));
  const mechanism=Buffer.from("SCRAM-SHA-256"),initial=Buffer.from("n,,n=alice,r=random");
  return [
    {name:"startup",input:startup,operation:0,expected:Buffer.concat([u32(9+startup.length),u32(196608),startup,Buffer.from([0])])},
    {name:"startup minor",input:startup,operation:0,arg:2,expected:Buffer.concat([u32(9+startup.length),u32(196610),startup,Buffer.from([0])])},
    {name:"query",input:Buffer.from("SELECT '\u041f\u0440\u0438\u0432\u0435\u0442 \ud83c\udf0d'"),operation:1,expected:message("Q",cstr("SELECT '\u041f\u0440\u0438\u0432\u0435\u0442 \ud83c\udf0d'"))},
    {name:"parse",input:Buffer.concat([name,sql]),operation:2,meta:[name.length,23,25],expected:message("P",cstr(name),cstr(sql),u16(2),u32(23),u32(25))},
    {name:"bind mixed",input:bindInput,operation:3,meta:bindMeta,expected:bindExpected},
    {name:"bind empty",input:Buffer.alloc(0),operation:3,meta:[0,0,0,0],expected:message("B",strings("",""),u16(0),u16(0),u16(0))},
    {name:"describe",input:name,operation:4,arg:83,expected:message("D",Buffer.from("S"),cstr(name))},
    {name:"execute",input:portal,operation:5,arg:100,expected:message("E",cstr(portal),u32(100))},
    ...[[6,"S"],[7,"H"],[8,"X"],[14,"c"]].map(([operation,tag])=>({name:tag,input:Buffer.alloc(0),operation,expected:message(tag)})),
    {name:"close",input:portal,operation:9,arg:80,expected:message("C",Buffer.from("P"),cstr(portal))},
    {name:"password",input:Buffer.from("synthetic"),operation:10,expected:message("p",cstr("synthetic"))},
    {name:"SASL initial",input:Buffer.concat([mechanism,initial]),operation:11,meta:[mechanism.length,initial.length],expected:message("p",cstr(mechanism),u32(initial.length),initial)},
    {name:"SASL absent",input:mechanism,operation:11,meta:[mechanism.length,0xffffffff],expected:message("p",cstr(mechanism),u32(-1))},
    {name:"SASL response",input:initial,operation:12,expected:message("p",initial)},
    {name:"copy data",input:Buffer.from([0,255,13,10]),operation:13,expected:message("d",Buffer.from([0,255,13,10]))},
    {name:"copy fail",input:Buffer.from("cancelled"),operation:15,expected:message("f",cstr("cancelled"))},
    {name:"SSL",input:Buffer.alloc(0),operation:16,expected:Buffer.concat([u32(8),u32(80877103)])},
    {name:"GSSENC",input:Buffer.alloc(0),operation:17,expected:Buffer.concat([u32(8),u32(80877104)])},
    {name:"cancel legacy",input:Buffer.from([1,2,3,4]),operation:18,arg:1234,expected:Buffer.concat([u32(16),u32(80877102),u32(1234),Buffer.from([1,2,3,4])])},
    {name:"cancel variable",input:Buffer.alloc(32,42),operation:18,arg:4321,expected:Buffer.concat([u32(44),u32(80877102),u32(4321),Buffer.alloc(32,42)])}
  ];
}
function backendCases(){return [
  row([Buffer.from("42"),null,Buffer.alloc(0),Buffer.from([0,255,1]),Buffer.from("\u4e2d\u6587")]),
  row([]),description([{name:"value",oid:23,size:4,table:123,attribute:2},{name:"\u0418\u043c\u044f",oid:25,format:1}]),description([]),
  message("S",strings("client_encoding","UTF8")),message("E",Buffer.from("S"),cstr("ERROR"),Buffer.from("C"),cstr("22012"),Buffer.from("M"),cstr("division by zero"),Buffer.from([0])),
  message("N",Buffer.from("V"),cstr("NOTICE"),Buffer.from([0])),message("C",cstr("SELECT 1")),
  ...[0,2,3,6,7,9].map(c=>message("R",u32(c))),message("R",u32(5),Buffer.from([1,2,3,4])),
  message("R",u32(10),strings("SCRAM-SHA-256","SCRAM-SHA-256-PLUS","")),
  ...[8,11,12,99].map(c=>message("R",u32(c),Buffer.from([0,1,255]))),
  ...["I","T","E"].map(s=>message("Z",Buffer.from(s))),
  message("K",u32(55),Buffer.alloc(4,7)),message("K",u32(77),Buffer.alloc(32,5)),
  message("A",u32(123),strings("channel","payload")),message("t",u16(2),u32(23),u32(25)),
  ...["G","H","W"].map(t=>message(t,Buffer.from([1]),u16(2),u16(0),u16(1))),
  message("V",u32(-1)),message("V",u32(3),Buffer.from([0,255,42])),
  message("v",u32(2),u32(2),strings("_pq_.one","_pq_.two")),
  ...["1","2","3","n","s","I","c"].map(t=>message(t)),message("d",Buffer.from([0,255,13,10])),message("?",Buffer.from([9,8,7]))
];}

test("GS PostgreSQL encodes the standard startup, simple, extended, SASL and COPY messages",()=>{
  for(const c of encoderCases()){
    const r=encode(c.input,c.operation,c.meta,c.arg);
    assert.equal(r.status,1,c.name);assert.deepEqual(r.output,c.expected,c.name);
  }
});
test("GS PostgreSQL backend descriptions retain byte spans, binary values and exact NULL distinctions",()=>{
  for(const input of backendCases()){
    const r=decode(input);assert.equal(r.status,1,input.toString("hex"));assert.equal(r.h[3],input.length);assert.equal(r.h[4],input[0]);
    assert.equal(r.h[8],5);assert.equal(r.h[9],input.length-5);
    for(const d of r.descriptors){assert.ok(d.start>=5);assert.ok(d.start+d.length<=input.length);}
  }
  const values=[Buffer.from("42"),null,Buffer.alloc(0),Buffer.from([0,255,1])],decoded=decode(row(values));
  assert.deepEqual(decoded.descriptors.map(d=>d.flag?null:d.bytes),values);
  const cols=decode(description([{name:"value",oid:23,size:4,table:123,attribute:2},{name:"\u0418\u043c\u044f",oid:25,format:1}]));
  assert.equal(cols.descriptors[0].table,123);assert.equal(cols.descriptors[0].attribute,2);
  assert.equal(cols.descriptors[0].oid,23);assert.equal(cols.descriptors[0].size,4);
  assert.equal(cols.descriptors[1].modifier,0xffffffff);assert.equal(cols.descriptors[1].format,1);
  assert.equal(cols.descriptors[1].bytes.toString(),"\u0418\u043c\u044f");
  assert.equal(decode(message("?",Buffer.from([1]))).h[12],1);
});
test("GS PostgreSQL framing leaves pipelined messages untouched and accepts every valid split",()=>{
  const cases=backendCases(),stream=Buffer.concat(cases);let offset=0;
  for(const input of cases){
    const r=decode(stream,{start:offset});assert.equal(r.status,1);assert.equal(r.h[3],input.length);
    for(let n=0;n<input.length;n++)assert.equal(decode(input,{n}).status,0,`${input[0]} split ${n}`);
    offset+=r.h[3];
  }
  assert.equal(offset,stream.length);assert.equal(decode(stream,{start:offset}).status,0);
});
test("GS PostgreSQL rejects malformed known fields without publishing partial records",()=>{
  const invalid=[
    Buffer.from([90,0,0,0,3]),Buffer.from([90,255,255,255,255]),
    message("Z",Buffer.from("X")),message("Z",Buffer.from("II")),message("1",Buffer.from([0])),
    message("D",u16(1),u32(-2)),message("D",u16(1),u32(4),Buffer.from([1])),message("D",u16(0),Buffer.from([0])),
    message("D",u16(65535)),message("T",u16(1),cstr("name")),
    message("T",u16(1),cstr("name"),u32(0),u16(0),u32(23),u16(4),u32(-1),u16(2)),
    message("S",cstr("only-one")),message("C",Buffer.from("unterminated")),message("E",Buffer.from("Munterminated")),
    message("E",Buffer.from([0,1])),message("R",u32(0),Buffer.from([0])),message("R",u32(5),Buffer.alloc(3)),
    message("R",u32(10),cstr("SCRAM-SHA-256")),message("R",u32(10),Buffer.from([0])),
    message("K",u32(1),Buffer.alloc(3)),message("K",u32(1),Buffer.alloc(257)),
    message("A",u32(2),cstr("channel")),message("t",u16(2),u32(23)),
    message("G",Buffer.from([2]),u16(0)),message("H",Buffer.from([1]),u16(1),u16(2)),
    message("v",u32(2),u32(0xffffffff)),message("v",u32(2),u32(1),Buffer.from("missing-null")),
    message("V",u32(4),Buffer.alloc(3))
  ];
  for(const input of invalid){const r=decode(input);assert.equal(r.status,2,input.toString("hex"));assert.equal(r.h[2],0);assert.equal(r.h[3],0);assert.equal(r.h[11],0);}
});
test("GS PostgreSQL rejects invalid frontend geometry, NUL injection and format codes",()=>{
  const invalid=[
    [Buffer.from("bad\0query"),1,[],0],[Buffer.from("user\0value"),0,[],0],[Buffer.from("\0value\0"),0,[],0],
    [Buffer.alloc(0),0,[],65536],[Buffer.from("q"),2,[],0],[Buffer.from("q"),2,[2],0],
    [Buffer.alloc(0),3,[0,0,1,0,0,2],0],[Buffer.alloc(0),3,[0,0,0,1,2],0],
    [Buffer.from("extra"),3,[0,0,0,0],0],[Buffer.alloc(0),3,[0,0,1,0,0xfffffffe,0],0],
    [Buffer.alloc(0),4,[],1],[Buffer.alloc(0),5,[],0x80000000],[Buffer.from("x"),6,[],0],
    [Buffer.from("mech"),11,[4,1],0],[Buffer.from("mech"),11,[0,4],0],
    [Buffer.alloc(3),18,[],2],[Buffer.alloc(257),18,[],2],[Buffer.alloc(0),19,[],0]
  ];
  for(const [input,op,meta,arg] of invalid){const r=encode(input,op,meta,arg);assert.ok(r.status===2||r.status===4,`${op}/${meta}`);assert.equal(r.h[2],0);}
  for(const n of [-1,5])assert.equal(encode(Buffer.from([1]),13,[],0,{n}).status,4);
  for(const start of [-1,7])assert.equal(decode(message("Z",Buffer.from("I")),{start}).status,4);
});
test("GS PostgreSQL caller-owned capacities are exact and packed writes preserve neighboring bytes",()=>{
  const input=Buffer.from("SELECT 1"),expected=message("Q",cstr(input));
  for(const capacity of [0,1,7,31,32,33]){
    const r=encode(input,1,[],0,{capacity});assert.equal(r.words.length,capacity);if(capacity)assert.equal(r.status,3);
  }
  const r=encode(input,1,[],0,{capacity:40,fill:0xa5a5a5a5});assert.deepEqual(r.output,expected);
  assert.equal(unpack(r.words).subarray(128+expected.length).every(v=>v===0xa5),true);
  for(const capacity of [32,41]){const r=decode(row([Buffer.from("one")]),{capacity});assert.equal(r.status,3);assert.equal(r.h[11],0);}
  assert.equal(decode(row([Buffer.from("one")]),{capacity:42}).status,1);
});
test("GS PostgreSQL streaming receiver consumes each byte once and stops at the first complete message",()=>{
  const a=row([Buffer.from("hello"),null,Buffer.from([0,255])]),b=message("Z",Buffer.from("I"));
  for(let split=0;split<=a.length;split++){
    let s=Array(256).fill(0n);
    for(const chunk of [a.subarray(0,split),Buffer.concat([a.subarray(split),b])]){
      const before=unpack(s);s=runNativeProgram(program,"pg_receive",{s,input:packed(chunk),n:BigInt(chunk.length)});
      assert.ok(Number(s[0])===0||Number(s[0])===1);assert.ok(Number(s[3])<=chunk.length);assert.equal(before.length,unpack(s).length);
    }
    assert.equal(Number(s[0]),1);assert.deepEqual(unpack(s).subarray(128,128+Number(s[2])),a);
    assert.equal(Number(s[3]),a.length-split);
    s=runNativeProgram(program,"pg_receive_reset",{s});
    s=runNativeProgram(program,"pg_receive",{s,input:packed(b),n:BigInt(b.length)});
    assert.equal(Number(s[0]),1);assert.deepEqual(unpack(s).subarray(128,134),b);
  }
  let s=Array(64).fill(0n);
  for(const c of a){s=runNativeProgram(program,"pg_receive",{s,input:[BigInt(c)],n:1n});assert.equal(Number(s[3]),1);}
  assert.equal(Number(s[0]),1);assert.deepEqual(unpack(s).subarray(128,128+a.length),a);
  const huge=Buffer.concat([Buffer.from("D"),u32(0x7fffffff)]);
  assert.equal(Number(runNativeProgram(program,"pg_receive",{s:Array(64).fill(0n),input:packed(huge),n:5n})[0]),3);
});
function nativeFrame(target,input,{capacity=512,meta=[],n=input.length,operation=0,arg=0,start=0,state}={}){
  const data=packed(input),header=target==="encode"?[capacity,data.length,meta.length,n,operation,arg]:target==="decode"?[capacity,data.length,n,start]:[capacity,data.length,n];
  const payload=target==="receive"?[...(state??Array(capacity).fill(0n)),...data]:target==="encode"?[...data,...meta.map(BigInt)]:data;
  const b=Buffer.alloc(8*header.length+4*payload.length);header.forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));
  payload.forEach((v,i)=>b.writeUInt32LE(Number(v),8*header.length+4*i));return b;
}
const outputWords=buffer=>Array.from({length:buffer.length/4},(_,i)=>BigInt(buffer.readUInt32LE(4*i)));
test("PostgreSQL encoder, decoder and receiver execute as independently checked freestanding GS ELFs",{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-postgres-native-"));let observations=0;
  try{
    const binaries={};
    for(const target of ["encode","decode","receive"]){
      const artifact=compilePostgresTarget(target),file=join(dir,target);writeFileSync(file,artifact.image,{mode:0o700});
      for(const field of ["interpreter","dynamicLinker","libc"])assert.equal(artifact.manifest.runtime[field],false);
      binaries[target]=(input,options={})=>spawnSync(file,[],{input:nativeFrame(target,input,options),env:{PATH:""},timeout:10000,maxBuffer:4*1024*1024});
      const corrupt=Buffer.from(artifact.image);corrupt[corrupt.length-1]^=1;
      assert.throws(()=>verifyNativeLinuxExecutable(program,postgresTargets[target].name,corrupt,{regionOptions:postgresTargets[target].options,isolate:true}));
      console.log(`postgres ${target}: ${artifact.image.length} ELF bytes`);
    }
    for(const c of encoderCases()){
      const r=binaries.encode(c.input,c);assert.equal(r.status,0,c.name+": "+r.stderr?.toString());assert.deepEqual(r.stdout,c.expected,c.name);observations++;
    }
    for(const input of backendCases()){
      const r=binaries.decode(input);assert.equal(r.status,0,r.stderr?.toString());assert.deepEqual(outputWords(r.stdout),decode(input).words);observations++;
    }
    let seed=0x13579bdf;
    for(let i=0;i<160;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const length=seed%97,input=Buffer.alloc(length);for(let j=0;j<length;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;input[j]=seed&255;}
      if(i%2===0&&length>=5){input[0]=[68,84,83,69,82,90,116,118,71,63][i%10];input.writeUInt32BE(length-1,1);}
      const r=binaries.decode(input);assert.equal(r.status,0);assert.deepEqual(outputWords(r.stdout),decode(input).words,`mutation ${i}`);observations++;
    }
    const a=row([Buffer.from("native"),null,Buffer.from([0,255])]),b=message("Z",Buffer.from("I"));let state=Array(128).fill(0n);
    for(const chunk of [a.subarray(0,3),a.subarray(3,11),Buffer.concat([a.subarray(11),b])]){
      const r=binaries.receive(chunk,{capacity:128,state});assert.equal(r.status,0);state=outputWords(r.stdout);observations++;
    }
    assert.equal(Number(state[0]),1);assert.deepEqual(unpack(state).subarray(128,128+a.length),a);assert.equal(Number(state[3]),a.length-11);
    for(const options of [{operation:1,capacity:32},{operation:1}]){
      const r=binaries.encode(Buffer.from("bad\0query"),options);assert.equal(r.status,3);assert.equal(r.stdout.length,0);observations++;
    }
    const truncated=spawnSync(join(dir,"encode"),[],{input:Buffer.alloc(1),env:{PATH:""},timeout:10000});assert.equal(truncated.status,2);assert.equal(truncated.stdout.length,0);
    console.log("freestanding PostgreSQL observations",observations);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("PostgreSQL public contracts prove preservation of caller-owned region extents",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const proof=await verifier.checkProgram(program);
    for(const fn of program.functions.filter(f=>f.ensures.length))assert.equal(proof.functions.find(f=>f.name===fn.name)?.status,"proven",fn.name);
  }finally{await verifier.close();}
});

test("GS PostgreSQL validates mathematical metadata before projecting to unsigned wire words",()=>{
  for(const [operation,input,meta] of [
    [2,Buffer.from("q"),[-1]],[2,Buffer.from("q"),[0,-1]],[2,Buffer.from("q"),[0,0x100000000]],
    [3,Buffer.alloc(0),[-1,0,0,0]],[3,Buffer.alloc(0),[0,-1,0,0]],[3,Buffer.alloc(0),[0,0,-1,0]],
    [3,Buffer.alloc(0),[0,0,0,-1]],[3,Buffer.alloc(0),[0,0,1,0,-1,0]],
    [3,Buffer.alloc(0),[0,0,1,0,0,-1]],[3,Buffer.alloc(0),[0,0,0,1,-1]],
    [11,Buffer.from("mechanism"),[-1,10]],[11,Buffer.from("mechanism"),[9,-1]]
  ]){const r=encode(input,operation,meta);assert.ok(r.status===2||r.status===4,`${operation}/${meta}`);assert.equal(r.h[2],0);}
});
test("GS PostgreSQL receiver checks restored state before resuming byte writes",()=>{
  const packet=row([Buffer.from("state"),null]),input=packed(packet);
  const initial=runNativeProgram(program,"pg_receive_reset",{s:Array(128).fill(0n)});
  const partial=runNativeProgram(program,"pg_receive",{s:initial,input,n:6n});
  const complete=runNativeProgram(program,"pg_receive",{s:initial,input,n:BigInt(packet.length)});
  const cases=[[initial,0,99],[initial,1,0],[initial,2,1],[initial,14,0xffffffff],
    [partial,4,0],[partial,5,1],[partial,14,0],[complete,2,0],[complete,14,6],[complete,5,0xffffffff]];
  for(const [base,index,value] of cases){
    const s=[...base];s[index]=BigInt(value);
    const r=runNativeProgram(program,"pg_receive",{s,input:[],n:0n});assert.equal(Number(r[0]),4,`${index}/${value}`);assert.equal(Number(r[2]),0);
  }
  const resumed=runNativeProgram(program,"pg_receive",{s:partial,input:packed(packet.subarray(6)),n:BigInt(packet.length-6)});
  assert.equal(Number(resumed[0]),1);assert.deepEqual(unpack(resumed).subarray(128,128+packet.length),packet);
});

test("GS application example owns the prepared SQL and signed binary parameter encoding",async()=>{
  const dir=linux?mkdtempSync(join(tmpdir(),"gs-postgres-example-")):null;
  try{
    let executable;
    if(linux){const artifact=compilePostgresTarget("example");executable=join(dir,"example");writeFileSync(executable,artifact.image,{mode:0o700});}
    for(const [a,b] of [[41,1],[-17,5],[-2147483648,2147483647]]){
      const expected=[
        message("P",strings("","SELECT $1::int4 + $2::int4"),u16(2),u32(23),u32(23)),
        message("B",strings("",""),u16(1),u16(1),u16(2),u32(4),u32(a),u32(4),u32(b),u16(1),u16(1)),
        message("E",cstr(""),u32(0)),message("S")
      ];
      for(let phase=0;phase<4;phase++){
        const r=stateResult(runNativeProgram(postgresExampleProgram,"native_postgres_sum",{s:Array(128).fill(0n),phase:BigInt(phase),a:BigInt(a),b:BigInt(b)}));
        assert.equal(r.status,1);assert.deepEqual(r.output,expected[phase]);
        if(executable){
          const frame=Buffer.alloc(32);[128,phase,a,b].forEach((value,i)=>frame.writeBigInt64LE(BigInt(value),8*i));
          const native=spawnSync(executable,[],{input:frame,env:{PATH:""},timeout:10000});
          assert.equal(native.status,0);assert.deepEqual(native.stdout,expected[phase]);
        }
      }
    }
    const verifier=await createNativeVerifier({solver:"native"});
    try{const proof=await verifier.checkProgram(postgresExampleProgram);assert.equal(proof.functions.find(f=>f.name==="native_postgres_sum").status,"proven");}
    finally{await verifier.close();}
  }finally{if(dir)rmSync(dir,{recursive:true,force:true});}
});

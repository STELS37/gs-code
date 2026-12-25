import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {readSelfhostSource} from "../src/selfhost/modules.mjs";

const module={source:"selfhost/json.gs",dependencies:["selfhost/utf8.gs"]};
const program=compileNative(readSelfhostSource(module));
const linux=process.platform==="linux"&&process.arch==="x64";
const options={regionOptions:{kind:"s32",zeroOwned:true},isolate:true};
const utf8=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const bytes=value=>Buffer.isBuffer(value)?value:Buffer.from(value,"utf8");
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function text(units){let result="";for(let i=0;i<units.length;i+=8192)result+=String.fromCharCode(...units.slice(i,i+8192));return result;}
function packed(raw){const padded=Buffer.alloc(Math.ceil(raw.length/4)*4);raw.copy(padded);return Array.from({length:padded.length/4},(_,i)=>padded.readInt32LE(4*i));}
function model(name,input,capacity,scalars={},fill=0){return runNativeProgram(program,name,{s:Array(capacity).fill(BigInt(fill)),input,...scalars}).map(Number);}
function parse(raw,capacity=16+10*(bytes(raw).length+1),fill=0){raw=bytes(raw);return model("json_parse",packed(raw),capacity,{n:raw.length},fill);}
function decode(raw,start=0,end=bytes(raw).length,capacity=10+bytes(raw).length){raw=bytes(raw);return model("json_string_decode",packed(raw),capacity,{n:raw.length,start,end});}
function encode(value,capacity=6+6*value.length+2){return model("json_string_encode",units(value),capacity);}
const payload=s=>s.slice(s[1],s[1]+s[2]);
const field=(s,node,index)=>s[16+10*node+index];
function canonical(raw,s,node=0){
  const kind=field(s,node,0),start=field(s,node,1),end=field(s,node,2);
  if(kind!==1&&kind!==2)return JSON.parse(utf8.decode(raw.subarray(start,end)));
  let child=field(s,node,4);
  if(kind===2){const result=[];while(child>=0){result.push(canonical(raw,s,child));child=field(s,child,5);}return result;}
  const result={};
  while(child>=0){
    assert.equal(field(s,child,0),8);
    const key=canonical(raw,s,child),value=field(s,child,5);
    assert.ok(value>=0);Object.defineProperty(result,key,{value:canonical(raw,s,value),writable:true,enumerable:true,configurable:true});
    child=field(s,value,5);
  }
  return result;
}
function tape(raw,s){
  assert.equal(s[0],1);assert.equal(s[3],-1);assert.equal(s[4],0);assert.equal(s[6],0);
  assert.equal(s[12],16);assert.equal(s[13],16+10*s[2]);assert.equal(s[14],raw.length);
  assert.ok(s[13]<=s.length);assert.equal(field(s,0,3),-1);assert.equal(field(s,0,9),s[2]);
  const owned=new Set([0]);
  for(let node=0;node<s[2];node++){
    const kind=field(s,node,0),start=field(s,node,1),end=field(s,node,2),parent=field(s,node,3),subtree=field(s,node,9);
    assert.ok(kind>=1&&kind<=8);assert.ok(start>=0&&end>start&&end<=raw.length);assert.ok(subtree>node&&subtree<=s[2]);
    if(parent>=0){assert.ok(parent<node);assert.ok(start>field(s,parent,1));assert.ok(end<field(s,parent,2));}
    if(kind!==1&&kind!==2){assert.equal(subtree,node+1);assert.equal(field(s,node,4),-1);assert.equal(field(s,node,7),0);continue;}
    let child=field(s,node,4),last=-1,count=0;
    while(child>=0){
      assert.ok(child>last&&child>node&&child<subtree);assert.equal(field(s,child,3),node);assert.ok(!owned.has(child));owned.add(child);
      last=child;child=field(s,child,5);count++;assert.ok(count<=s[2]);
    }
    assert.equal(count,field(s,node,7));assert.equal(last,field(s,node,6));if(kind===1)assert.equal(count%2,0);
  }
  assert.equal(owned.size,s[2]);
}
const valid=[
  "null","true","false","0","-0","-9223372036854775808","18446744073709551617","0.1","-12.50e+1234","1E-7",
  '""','"a\\n\\r\\t\\b\\f\\/\\\\\\\"\\u0000\\uD800\\uDfff"','"Русский 中文 العربية हिन्दी 🌍"',
  '"\u007f\u0080\u07ff\u0800\ud7ff\ue000\uffff\u{10000}\u{10ffff}"',
  "[]","{}","[[]]",'{"a":[0,true,false,null,"x",{"b":[]}]}',
  '{"x":1,"x":2,"\\u0078":3}', '{"__proto__":{"polluted":true},"constructor":0}',
  ' \t\n\r { "a" : [ 1 , 2 ] } \r\n'
];
const invalid=[
  ""," ","undefined","NaN","Infinity","+1","01","-01","-",".1","1.","1e","1e+","1e-","1e+-1","--1","1 2",
  "tru","truefalse","False","nul","null\0","nullx","[","{","[1,]","[,1]","[1 2]","[1}","{]","{,}",
  '{"a"}', '{"a":}', '{"a":1,}', '{"a":1 "b":2}', '{"a",1}', '{1:2}', '{"a":1}:', '[] []',
  '"', '"a', '"a\\', '"a\n"','"\\v"','"\\x00"','"\\u123"','"\\uGGGG"','"\\u12+4"','"x"x',
  '\ufeff{}','\u00a0null','/*x*/null','null//x','[true\v,false]'
];
const malformedUtf8=[
  [0x80],[0xc0,0x80],[0xc1,0xbf],[0xc2],[0xc2,0x20],[0xe0,0x80,0x80],[0xed,0xa0,0x80],
  [0xed,0xbf,0xbf],[0xe2,0x82],[0xe2,0x28,0xa1],[0xf0,0x80,0x80,0x80],[0xf4,0x90,0x80,0x80],
  [0xf5,0x80,0x80,0x80],[0xff],[0xf0,0x90,0x80]
].map(values=>Buffer.from([34,...values,34]));
function randomCases(count=100){
  let state=0x5edcba91;
  const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state;};
  const chars=['a','"','\\','\0','\n','é','文','🌍','\ud800','\udfff','\u2028'];
  const string=()=>Array.from({length:next()%8},()=>chars[next()%chars.length]).join("");
  const value=depth=>{
    const choice=next()%(depth?7:5);
    return choice===0?null:choice===1?Boolean(next()%2):choice===2?(next()%200000-100000):choice===3?string():choice===4?(next()%1000)/10:
      choice===5?Array.from({length:next()%5},()=>value(depth-1)):Object.fromEntries(Array.from({length:next()%5},()=>[string(),value(depth-1)]));
  };
  return Array.from({length:count},()=>JSON.stringify(value(3)));
}
const random=randomCases();
test("GS packed JSON parsing preserves a navigable lossless structural tape",()=>{
  for(const source of valid.concat(random)){
    const raw=bytes(source),s=parse(raw);tape(raw,s);assert.deepEqual(canonical(raw,s),JSON.parse(source),source);
    for(let node=0;node<s[2];node++)if([3,8].includes(field(s,node,0))){
      const d=decode(raw,field(s,node,1),field(s,node,2));assert.equal(d[0],1);assert.equal(text(payload(d)),canonical(raw,s,node));
    }
  }
});
test("GS rejects malformed JSON, malformed UTF-8 and every invalid input extent without exposing partial nodes",()=>{
  for(const source of invalid.concat(malformedUtf8)){
    const raw=bytes(source),s=parse(raw,undefined,0x31313131);
    assert.equal(s[0],2,String(source));assert.equal(s[2],0);assert.equal(s[4],-1);assert.equal(s[13],16);assert.ok(s[1]>=0&&s[1]<=raw.length);
  }
  for(const n of [-1,5]){const s=model("json_parse",[0],64,{n});assert.equal(s[0],2);assert.equal(s[2],0);}
  const raw=bytes('[]junk');const s=model("json_parse",packed(raw),26,{n:2});assert.equal(s[0],1);assert.equal(field(s,0,2),2);
});
test("GS parsing checks every truncation and ASCII mutation against an independent JSON parser",()=>{
  const samples=['{"x":[-12.3e+4,true,false,null,"\\uD83C\\uDF0D"]}','["Русский",{"x":"é"}]'];
  for(const source of samples){
    const raw=bytes(source);
    const cases=Array.from({length:raw.length+1},(_,i)=>raw.subarray(0,i));
    for(let i=0;i<raw.length;i++)for(const byte of [0,9,34,44,48,58,92,93,125,255]){const b=Buffer.from(raw);b[i]=byte;cases.push(b);}
    for(const b of cases){let accepted=true;try{JSON.parse(utf8.decode(b));}catch{accepted=false;}assert.equal(parse(b)[0]===1,accepted,b.toString('hex'));}
  }
});
test("GS arena admission is exact and every call resets a reused workspace",()=>{
  for(const source of valid){
    const full=parse(source),capacity=16+10*full[2];
    assert.deepEqual(parse(source,capacity,0x31313131).slice(0,capacity),full.slice(0,capacity));
    const short=parse(source,capacity-1);assert.equal(short[0],3);assert.equal(short[2],0);assert.equal(short[4],-1);
  }
  for(let capacity=0;capacity<16;capacity++){
    const s=parse('null',capacity);assert.equal(s.length,capacity);if(capacity)assert.equal(s[0],3);if(capacity>2)assert.equal(s[2],0);
  }
});
test("GS preserves number spelling and duplicate keys without precision or object-prototype coercion",()=>{
  const numbers=['9007199254740993','18446744073709551617','-0','1e100000','0.'+'0'.repeat(80)+'1','9'.repeat(300)];
  for(const number of numbers){const raw=bytes(number),s=parse(raw,26);assert.equal(s[0],1);assert.equal(field(s,0,0),4);assert.equal(raw.subarray(field(s,0,1),field(s,0,2)).toString(),number);}
  const s=parse('{"x":1,"x":2,"\\u0078":3}');assert.equal(field(s,0,7),6);
  assert.equal({}.polluted,undefined);
});
test("GS checked navigation handles nested siblings, duplicate members and absent indices",()=>{
  const s=parse('{"x":[{},[1],2],"x":false}');
  const invoke=(name,args)=>Number(runNativeProgram(program,name,{s,...args}));
  const key0=invoke('json_object_key',{node:0,index:0}),value0=invoke('json_object_value',{node:0,index:0});
  assert.equal(field(s,key0,0),8);assert.equal(field(s,value0,0),2);
  for(let index=0;index<3;index++)assert.equal(field(s,invoke('json_array_get',{node:value0,index}),0),[1,2,4][index]);
  assert.equal(field(s,invoke('json_object_value',{node:0,index:1}),0),6);
  for(const index of [-1,2,100])assert.equal(invoke('json_object_key',{node:0,index}),-1);
  for(const index of [-1,3,100])assert.equal(invoke('json_array_get',{node:value0,index}),-1);
  assert.equal(invoke('json_array_get',{node:0,index:0}),-1);
  for(const node of [-1,s[2],s[2]+100])assert.equal(invoke('json_node_kind',{node}),0);
});
const strings=['','ASCII\0','\b\f\n\r\t/\\"','Русский 中文 العربية हिन्दी 🌍','\ud800','\udfff','\ud800x\udfff','\ud800\udbff\udc00\udfff',
  '\u0001\u001f\u007f\u0080\u07ff\u0800\ud7ff\ue000\uffff\u{10000}\u{10ffff}','a\u0301\u2028\u2029'];
test("GS string codecs agree with JSON escaping and preserve lone UTF-16 surrogates",()=>{
  for(const value of strings){
    const e=encode(value);assert.equal(e[0],1);const raw=Buffer.from(payload(e));assert.deepEqual(raw,bytes(JSON.stringify(value)));
    const d=decode(raw,0,raw.length,10+value.length);assert.equal(d[0],1);assert.deepEqual(payload(d),units(value));
    const outer=Buffer.concat([bytes('prefix '),raw,bytes(' suffix')]);assert.deepEqual(payload(decode(outer,7,7+raw.length)),units(value));
  }
  for(const raw of ['"\\q"','"\\u123"','"\\uGGGG"','"a\nb"','"a"b"',...malformedUtf8]){const s=decode(raw);assert.equal(s[0],2,String(raw));assert.equal(s[2],0);}
  for(const input of [[-1],[65536],[0xd800,65536]]){const s=model('json_string_encode',input,40);assert.equal(s[0],2);assert.equal(s[2],0);}
  for(const [start,end] of [[-1,2],[0,1],[0,3],[1,2],[1,0]]){const s=decode('""',start,end);assert.equal(s[0],2);assert.equal(s[2],0);}
});
test("GS string codecs publish no partial payload on insufficient output space",()=>{
  for(const value of strings){
    const raw=bytes(JSON.stringify(value));
    const e=encode(value,6+raw.length);assert.equal(e[0],1);assert.equal(e[2],raw.length);
    const short=encode(value,5+raw.length);assert.equal(short[0],3);assert.equal(short[2],0);
    if(value.length){const d=decode(raw,0,raw.length,9+value.length);assert.equal(d[0],3);assert.equal(d[2],0);}
  }
});
const artifacts=new Map();
function executable(name,dir){
  if(!artifacts.has(name)){
    const artifact=compileNativeLinuxExecutable(program,name,options);
    assert.deepEqual(verifyNativeLinuxExecutable(program,name,artifact.image,options),artifact.manifest);
    assert.equal(artifact.manifest.runtime.interpreter,false);assert.equal(artifact.manifest.runtime.dynamicLinker,false);artifacts.set(name,artifact);
  }
  const file=join(dir,name);writeFileSync(file,artifacts.get(name).image,{mode:0o700});return file;
}
function withDir(fn){const dir=mkdtempSync(join(tmpdir(),'gs-json-test-'));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
function frame(capacity,input,scalars=[]){
  const b=Buffer.alloc(8*(2+scalars.length)+4*input.length);
  [capacity,input.length,...scalars].forEach((v,i)=>b.writeBigInt64LE(BigInt(v),8*i));
  input.forEach((v,i)=>b.writeInt32LE(v,8*(2+scalars.length)+4*i));return b;
}
function launch(file,capacity,input,scalars=[]){
  const r=spawnSync(file,[],{input:frame(capacity,input,scalars),env:{PATH:''},timeout:15000,maxBuffer:Math.max(1024*1024,capacity*4+4096)});
  assert.equal(r.status,0,r.error?.message??String(r.signal));assert.equal(r.stdout.length,capacity*4);
  return Array.from({length:capacity},(_,i)=>r.stdout.readInt32LE(i*4));
}
test("standalone GS parser ELF agrees byte-for-byte with the GS model on valid and invalid JSON",{skip:!linux},()=>withDir(dir=>{
  const file=executable('json_parse',dir);
  for(const value of valid.concat(invalid,malformedUtf8,random)){
    const raw=bytes(value),capacity=16+10*(raw.length+1);
    assert.deepEqual(launch(file,capacity,packed(raw),[raw.length]),parse(raw,capacity),String(value));
  }
  for(const n of [-1,5])assert.equal(launch(file,64,[0],[n])[0],2);
  for(const raw of valid.map(bytes)){const capacity=16+10*parse(raw)[2];assert.equal(launch(file,capacity,packed(raw),[raw.length])[0],1);assert.equal(launch(file,capacity-1,packed(raw),[raw.length])[0],3);}
}));
test("standalone GS string codecs need no Node, libc, external Unicode or JSON runtime",{skip:!linux},()=>withDir(dir=>{
  const encoder=executable('json_string_encode',dir),decoder=executable('json_string_decode',dir);
  for(const value of strings){
    const capacity=6+6*value.length+2,encoded=launch(encoder,capacity,units(value));assert.deepEqual(encoded,encode(value,capacity));
    const raw=Buffer.from(payload(encoded)),n=10+raw.length;
    assert.deepEqual(launch(decoder,n,packed(raw),[raw.length,0,raw.length]),decode(raw,0,raw.length,n));
  }
  for(const raw of malformedUtf8){const n=10+raw.length;assert.deepEqual(launch(decoder,n,packed(raw),[raw.length,0,raw.length]),decode(raw));}
}));
test("standalone GS JSON handles deep nesting and wide arrays using the arena rather than the process stack",{skip:!linux},()=>withDir(dir=>{
  const file=executable('json_parse',dir),depth=10000;
  const raw=bytes('['.repeat(depth)+'0'+']'.repeat(depth)),s=launch(file,16+10*(depth+1),packed(raw),[raw.length]);
  assert.equal(s[0],1);assert.equal(s[2],depth+1);assert.equal(field(s,0,9),depth+1);assert.equal(field(s,depth,0),4);
  const wide=bytes('['+Array.from({length:2500},(_,i)=>String(i)).join(',')+']');
  const w=launch(file,16+10*2501,packed(wide),[wide.length]);tape(wide,w);assert.equal(field(w,0,7),2500);assert.deepEqual(canonical(wide,w),JSON.parse(wide));
}));
test("standalone GS codecs round-trip every UTF-16 code unit with exact JSON.stringify spelling",{skip:!linux},()=>withDir(dir=>{
  const input=Array.from({length:65536},(_,i)=>i),value=text(input),encoder=executable('json_string_encode',dir),decoder=executable('json_string_decode',dir),parser=executable('json_parse',dir);
  const e=launch(encoder,6+6*input.length+2,input);assert.equal(e[0],1);const raw=Buffer.from(payload(e));assert.deepEqual(raw,bytes(JSON.stringify(value)));
  const d=launch(decoder,10+input.length,packed(raw),[raw.length,0,raw.length]);assert.equal(d[0],1);assert.deepEqual(payload(d),input);
  const s=launch(parser,26,packed(raw),[raw.length]);assert.equal(s[0],1);assert.equal(s[2],1);assert.equal(field(s,0,2),raw.length);
}));

function streamBegin(capacity){return runNativeProgram(program,'json_stream_begin',{s:Array(capacity).fill(0n)}).map(Number);}
function feed(s,raw,complete=false){raw=bytes(raw);return runNativeProgram(program,'json_feed',{s,input:packed(raw),n:raw.length,complete}).map(Number);}
test("GS incremental JSON accepts every byte split including UTF-8, escapes, literals and exponents",()=>{
  for(const source of valid.concat(random.slice(0,20))){
    const raw=bytes(source),capacity=16+10*(raw.length+1),expected=parse(raw,capacity);
    for(let split=0;split<=raw.length;split++){
      const first=feed(streamBegin(capacity),raw.subarray(0,split));assert.equal(first[0],4,source);
      assert.equal(Number(runNativeProgram(program,'json_node_kind',{s:first,node:0})),0);
      const result=feed(first,raw.subarray(split),true);assert.deepEqual(result,expected,source+' split '+split);
    }
    let state=streamBegin(capacity);
    for(let i=0;i<raw.length;i++){state=feed(state,raw.subarray(i,i+1));assert.equal(state[0],4,source);}
    assert.deepEqual(feed(state,Buffer.alloc(0),true),expected,source+' single-byte chunks');
  }
});
test("GS incremental JSON retains errors, reports absolute offsets and checks finalization",()=>{
  for(const source of invalid.concat(malformedUtf8)){
    const raw=bytes(source),capacity=16+10*(raw.length+1),expected=parse(raw,capacity);
    for(let split=0;split<=raw.length;split++){
      const a=feed(streamBegin(capacity),raw.subarray(0,split)),result=feed(a,raw.subarray(split),true);
      assert.equal(result[0],2,String(source));assert.equal(result[1],expected[1]);assert.equal(result[2],0);assert.equal(result[4],-1);
      assert.deepEqual(feed(result,bytes('null'),true),result);
    }
  }
  const done=feed(streamBegin(26),'null',true);assert.equal(done[0],1);assert.equal(feed(done,'')[0],2);
  const empty=feed(streamBegin(26),'');assert.equal(empty[0],4);assert.equal(feed(empty,'',true)[0],2);
  const short=feed(streamBegin(25),'null',true);assert.equal(short[0],3);assert.equal(short[2],0);
  for(const n of [-1,5]){const result=runNativeProgram(program,'json_feed',{s:streamBegin(26),input:[0],n,complete:false}).map(Number);assert.equal(result[0],2);}
  for(let capacity=0;capacity<16;capacity++){const result=streamBegin(capacity);assert.equal(result.length,capacity);if(capacity)assert.equal(result[0],3);}
});
test("standalone GS incremental transport persists state across independently executed chunk calls",{skip:!linux},()=>withDir(dir=>{
  const o={regionOptions:{kind:'s32'},isolate:true};
  const artifact=compileNativeLinuxExecutable(program,'json_feed',o);
  assert.deepEqual(verifyNativeLinuxExecutable(program,'json_feed',artifact.image,o),artifact.manifest);
  const file=join(dir,'json-feed');writeFileSync(file,artifact.image,{mode:0o700});
  function nativeFeed(s,raw,complete){
    const input=packed(raw),b=Buffer.alloc(32+4*(s.length+input.length));
    [s.length,input.length,raw.length,complete?1:0].forEach((n,i)=>b.writeBigInt64LE(BigInt(n),i*8));
    s.forEach((v,i)=>b.writeInt32LE(v,32+4*i));input.forEach((v,i)=>b.writeInt32LE(v,32+4*(s.length+i)));
    const result=spawnSync(file,[],{input:b,env:{PATH:''},timeout:15000,maxBuffer:s.length*4+4096});
    assert.equal(result.status,0,result.error?.message??String(result.signal));assert.equal(result.stdout.length,s.length*4);
    return Array.from({length:s.length},(_,i)=>result.stdout.readInt32LE(4*i));
  }
  for(const source of valid.concat(invalid,malformedUtf8)){
    const raw=bytes(source),capacity=16+10*(raw.length+1);
    let state=streamBegin(capacity),canonical=state;
    for(let i=0;i<raw.length;i++){
      const chunk=raw.subarray(i,i+1);state=nativeFeed(state,chunk,false);canonical=feed(canonical,chunk);
      assert.deepEqual(state,canonical,String(source)+' at '+i);
    }
    state=nativeFeed(state,Buffer.alloc(0),true);canonical=feed(canonical,Buffer.alloc(0),true);assert.deepEqual(state,canonical);
    const expected=parse(raw,capacity);assert.equal(state[0],expected[0]);assert.equal(state[1],expected[1]);
    if(state[0]===1)assert.deepEqual(state,expected);
  }
}));

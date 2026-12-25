import test from "node:test";
import assert from "node:assert/strict";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {readSelfhostSource} from "../src/selfhost/modules.mjs";
import {httpModule,wireExecutableTargets} from "../src/stdlib/wire-targets.mjs";

const source=readSelfhostSource(httpModule);
const program=compileNative(source),linux=process.platform==="linux"&&process.arch==="x64";
const bytes=input=>typeof input==="string"?Buffer.from(input,"latin1"):Buffer.from(input);
function pack(input){const b=bytes(input),p=Buffer.alloc(Math.ceil(b.length/4)*4);b.copy(p);return Array.from({length:p.length/4},(_,i)=>BigInt(p.readUInt32LE(i*4)));}
function wordBytes(words){const out=Buffer.alloc(words.length*4);words.forEach((v,i)=>out.writeUInt32LE(Number(v),i*4));return out;}
function parse(input,capacity=256){const b=bytes(input);return runNativeProgram(program,"http_request",{s:Array(capacity).fill(0n),input:pack(b),n:BigInt(b.length)});}
function feed(s,input){const b=bytes(input);return runNativeProgram(program,"http_feed",{s,input:pack(b),n:BigInt(b.length)});}
function body(input,metadata,capacity=8+Math.ceil(bytes(input).length/4)){
  const s=runNativeProgram(program,"http_body",{s:Array(capacity).fill(0n),input:pack(input),metadata});
  return {status:Number(s[0]),count:Number(s[2]),output:s[0]===1n?wordBytes(s).subarray(32,32+Number(s[2])):Buffer.alloc(0)};
}
function descriptors(s){return Array.from({length:Number(s[25])},(_,i)=>s.slice(32+i*5,37+i*5).map(Number));}
function fields(input,s,kind=1){const b=bytes(input);return descriptors(s).filter(r=>r[0]===kind).map(([,a,n,c,m])=>[b.subarray(a,a+n).toString("latin1"),b.subarray(c,c+m).toString("latin1")]);}
function successful(input,expectedBody="",capacity=256){
  const b=bytes(input),s=parse(b,capacity);assert.equal(s[0],1n,JSON.stringify(input));
  assert.equal(s[9],BigInt(b.length));assert.equal(s[1],s[9]);assert.equal(s[10],BigInt(bytes(expectedBody).length));
  const output=body(b,s);assert.equal(output.status,1);assert.deepEqual(output.output,bytes(expectedBody));return s;
}
const get="GET /hello?x=1 HTTP/1.1\r\nHost: example.test\r\nX-Value: \t a b\t \r\nX-Empty:\t \r\n\r\n";
const fixed="POST /messages HTTP/1.1\r\nHost: example.test\r\nContent-Length: 5\r\n\r\na\0b\xffc";
const chunked='POST /messages HTTP/1.1\r\nHost: example.test\r\nTransfer-Encoding: Chunked\r\nTrailer: X-Check\r\n\r\n3;name="a\\\"b";flag\r\na\0b\r\n2 \t; next = token\r\n\xffc\r\n0;end=yes\r\nX-Check: good\r\n\r\n';
const valid=[get,fixed,chunked,"GET / HTTP/1.0\r\n\r\n","OPTIONS * HTTP/1.1\r\nHost: x\r\n\r\n","CONNECT example.test:443 HTTP/1.1\r\nHost: example.test:443\r\n\r\n","GET http://example.test/a HTTP/1.1\r\nHost: example.test\r\n\r\n","\r\n\r\nGET / HTTP/1.1\r\nHost: x\r\n\r\n"];
const request=(headers,body="")=>"POST / HTTP/1.1\r\nHost: x\r\n"+headers+"\r\n"+body;
const invalid=[
  ["GET / HTTP/1.1\r\n\r\n",2],
  ["GET / HTTP/1.1\r\nHost: x\r\nHost: y\r\n\r\n",2],
  ["GET / HTTP/1.1\nHost: x\n\n",2],
  ["GET / HTTP/1.1\rX",2],
  ["GET  / HTTP/1.1\r\nHost: x\r\n\r\n",2],
  ["GET /#fragment HTTP/1.1\r\nHost: x\r\n\r\n",2],
  ["GET / HTTP/1.2\r\nHost: x\r\n\r\n",2],
  ["G(ET / HTTP/1.1\r\nHost: x\r\n\r\n",2],
  [request("Content-Length : 1\r\n","x"),2],
  [request("X: a\r\n b\r\n"),2],
  [request("X: a\0b\r\n"),2],
  [request("X: a\x7fb\r\n"),2],
  [request("Content-Length: 1\r\nContent-Length: 2\r\n","ab"),2],
  [request("Content-Length: 1, 2\r\n","ab"),2],
  ...["","-1","+1","0x1","1.0","1 0","1,",",1",",","4294967296"].map(value=>[request(`Content-Length: ${value}\r\n`),value==="4294967296"?6:2]),
  [request("Content-Length: 4294967295\r\n"),6],
  [request("Transfer-Encoding: chunked\r\nContent-Length: 0\r\n","0\r\n\r\n"),2],
  [request("Transfer-Encoding: chunked\r\nTransfer-Encoding: chunked\r\n","0\r\n\r\n"),2],
  [request("Transfer-Encoding: gzip, chunked\r\n","0\r\n\r\n"),5],
  [request("Transfer-Encoding: gzip\r\n"),5],
  ["POST / HTTP/1.0\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n",2],
  ...["z\r\n","-1\r\n","+1\r\n","1\na","1\rXa","1\r\naX","1;\r\n","1;a=\r\n","1;a=\"unterminated\r\n","1;a=\"a\"x\r\n","0\r\nContent-Length: 1\r\n\r\n","0\r\nHost: x\r\n\r\n"].map(chunk=>[request("Transfer-Encoding: chunked\r\n",chunk),2]),
  [request("Transfer-Encoding: chunked\r\n","100000000\r\n"),6],
  [request("Connection: keep alive\r\n"),2]
];
test("GS HTTP request framing retains exact method, target, headers and body spans",()=>{
  const s=successful(get);assert.equal(s[4],3n);assert.equal(s[6],10n);assert.equal(s[7],1n);
  assert.deepEqual(fields(get,s),[["Host","example.test"],["X-Value","a b"],["X-Empty",""]]);
  assert.equal(s[24],0n);assert.equal(s[11],3n);
  const fixedState=successful(fixed,"a\0b\xffc");assert.equal(fixedState[24],1n);
  const chunkState=successful(chunked,"a\0b\xffc");assert.equal(chunkState[24],2n);assert.equal(chunkState[23],1n);
  assert.deepEqual(fields(chunked,chunkState,3),[["X-Check","good"]]);
  for(const text of valid.slice(3))successful(text);
  const empty=request("Transfer-Encoding: chunked\r\n","0\r\n\r\n");successful(empty);
  const repeated=request("content-LENGTH: 0003,\t3\r\nContent-Length: 3\r\nConnection: keep-alive, CLOSE\r\n","abc");
  const repeatedState=successful(repeated,"abc");assert.equal(repeatedState[16],3n);
  const obs=request("X: \x80\xff\r\n");assert.deepEqual(fields(obs,successful(obs)).at(-1),["X","\x80\xff"]);
});
test("GS HTTP rejects ambiguous framing and preserves incomplete versus invalid input",()=>{
  for(const [text,status] of invalid){const s=parse(text);assert.equal(Number(s[0]),status,JSON.stringify(text));assert.ok(Number(s[28])<=text.length);assert.equal(body(text,s).status,4);}
  for(const text of ["","G","GET / HTTP/1.1\r","GET / HTTP/1.1\r\nHost: x\r\n",request("Content-Length: 5\r\n","abc"),request("Transfer-Encoding: chunked\r\n","3\r\nab"),request("Transfer-Encoding: chunked\r\n","0\r\n")]){
    const s=parse(text);assert.equal(s[0],0n,JSON.stringify(text));assert.equal(body(text,s).status,4);
  }
});
test("GS HTTP cumulative feeds match one-shot parsing at every packet split",()=>{
  let splitCount=0;
  for(const text of [get,fixed,chunked]){
    const expected=parse(text);
    for(let split=0;split<=text.length;split++){
      const prefix=parse(text.slice(0,split));
      if(split<text.length)assert.equal(prefix[0],0n,`${split}: ${text}`);
      const actual=feed(prefix,text);assert.deepEqual(actual,expected,`${split}: ${text}`);splitCount++;
    }
    let state=runNativeProgram(program,"http_begin",{s:Array(256).fill(0n)});
    for(let end=1;end<=text.length;end++)state=feed(state,text.slice(0,end));
    assert.deepEqual(state,expected);
    assert.deepEqual(feed(state,text),expected);
  }
  console.log("HTTP packet-split equivalences",splitCount);
});
test("GS HTTP stops at the first pipelined message and reports descriptor and geometry failures",()=>{
  const combined=fixed+get,s=parse(combined);assert.equal(s[0],1n);assert.equal(s[9],BigInt(fixed.length));
  assert.equal(s[1],BigInt(fixed.length));assert.deepEqual(body(combined,s).output,bytes("a\0b\xffc"));
  successful(combined.slice(Number(s[9])));
  assert.equal(parse(get,32)[0],3n);assert.equal(parse(fixed,42)[0],3n);
  const exact=successful(fixed,"a\0b\xffc",47);assert.equal(exact.length,47);
  const empty=successful("GET / HTTP/1.0\r\n\r\n","",32);assert.equal(empty.length,32);
  assert.equal(feed(parse(get.slice(0,20)),get.slice(0,10))[0],4n);
  const badExtent=runNativeProgram(program,"http_request",{s:Array(32).fill(0n),input:[],n:1n});assert.equal(badExtent[0],4n);
  for(const capacity of [0,1,2,31]){const state=parse(get,capacity);assert.equal(state.length,capacity);if(capacity)assert.equal(state[0],3n);}
  const metadata=parse(fixed);assert.equal(body(fixed,metadata,8).status,3);
  const corrupted=[...metadata];corrupted[10]=99n;assert.equal(body(fixed,corrupted).status,4);
  const badSpan=[...metadata],at=32+5*2;badSpan[at+1]=99999n;assert.equal(body(fixed,badSpan).status,4);
  const badCount=[...metadata];badCount[25]=9999n;assert.equal(body(fixed,badCount).status,4);
});
function options(entry){return wireExecutableTargets.find(t=>t.linuxEntry===entry).linuxOptions;}
function frame(regions,scalars=[],zeroOwned=false){
  const header=Buffer.alloc(8*(regions.length+scalars.length));regions.forEach((r,i)=>header.writeBigUInt64LE(BigInt(r.length),i*8));
  scalars.forEach((s,i)=>header.writeBigUInt64LE(BigInt(s),8*(regions.length+i)));
  return Buffer.concat([header,...regions.slice(zeroOwned?1:0).map(wordBytes)]);
}
function temp(fn){const dir=mkdtempSync(join(tmpdir(),"gs-http-codec-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
function native(dir,entry){
  const regionOptions=options(entry),p=compileNative(source),a=compileNativeLinuxExecutable(p,entry,{regionOptions,isolate:true});
  assert.deepEqual(verifyNativeLinuxExecutable(p,entry,a.image,{regionOptions,isolate:true}),a.manifest);
  for(const key of ["interpreter","dynamicLinker","libc"])assert.equal(a.manifest.runtime[key],false);
  const file=join(dir,entry);writeFileSync(file,a.image,{mode:0o700});
  return {image:a.image,run:input=>spawnSync(file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:2*1024*1024})};
}
const metadataWords=result=>{assert.equal(result.status,0,result.stderr?.toString()??String(result.signal));assert.equal(result.stdout.length%4,0);return Array.from({length:result.stdout.length/4},(_,i)=>BigInt(result.stdout.readUInt32LE(4*i)));};
test("freestanding HTTP parsing, resume and dechunking match canonical GS execution",{skip:!linux},()=>temp(dir=>{
  const parser=native(dir,"http_request"),resume=native(dir,"http_feed"),extract=native(dir,"http_body");
  let observations=0;
  const parseNative=(input,capacity=256)=>{
    const b=bytes(input),r=parser.run(frame([Array(capacity).fill(0n),pack(b)],[b.length],true));observations++;
    return metadataWords(r);
  };
  for(const text of [...valid,...invalid.map(([text])=>text),get+fixed]){
    const s=parse(text),actual=parseNative(text);assert.deepEqual(actual,s.slice(0,Number(s[31])/4),JSON.stringify(text));
    if(s[0]===1n){const r=extract.run(frame([Array(8+Math.ceil(text.length/4)).fill(0n),pack(text),actual],[],true));
      observations++;assert.equal(r.status,0);assert.deepEqual(r.stdout,body(text,s).output);}
  }
  for(const text of [fixed,chunked])for(let split=0;split<=text.length;split++){
    const initial=parseNative(text.slice(0,split)),state=initial.concat(Array(256-initial.length).fill(0n));
    const r=resume.run(frame([state,pack(text)],[text.length]));observations++;
    assert.deepEqual(metadataWords(r),parseNative(text));
  }
  for(const input of [Buffer.alloc(0),frame([Array(256).fill(0n),pack(get)],[get.length],true).subarray(0,-1)]){
    const r=parser.run(input);observations++;assert.equal(r.status,2);assert.equal(r.stdout.length,0);
  }
  const small=parser.run(frame([Array(31).fill(0n),pack(get)],[get.length],true));assert.equal(small.status,3);assert.equal(small.stdout.length,0);
  const s=parseNative(fixed),r=extract.run(frame([Array(8).fill(0n),pack(fixed),s],[],true));assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  let seed=0x1234abcd;const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let i=0;i<80;i++){
    const b=bytes(valid[i%valid.length]);b[next()%b.length]=next()>>>24;
    const expected=parse(b),actual=parseNative(b);assert.deepEqual(actual,expected.slice(0,Number(expected[31])/4),b.toString("hex"));
  }
  console.log("freestanding HTTP observations",observations,"ELF bytes",parser.image.length,resume.image.length,extract.image.length);
}));
test("HTTP public contracts preserve owned memory geometry",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{const p=compileNative(source),proof=await verifier.checkProgram(p),declared=p.functions.filter(f=>f.name.startsWith("http_")&&f.ensures.length);
    for(const f of declared)assert.equal(proof.functions.find(x=>x.name===f.name)?.status,"proven",f.name);assert.equal(declared.length,5);
  }finally{await verifier.close();}
});

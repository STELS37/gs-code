import test, {before,after} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync,spawn} from "node:child_process";
import {createServer} from "node:http";
import {createConnection} from "node:net";
import {once} from "node:events";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {linuxRegionPlan} from "../src/native-machine-linux-regions-domain.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeHttp1,publishNativeHttp1,targets,verificationOptions,readHttp1Source} from "../integration/native-http1/build.mjs";

const source=readHttp1Source();
const program=compileNative(source),linux=process.platform==="linux"&&process.arch==="x64";
const options={isolate:true,regionOptions:{kind:"u32",zeroOwned:true,entryDomains:{n:[0,4294967295]}}};
const images=new Map();let directory,bundle;
const bytes=value=>Buffer.isBuffer(value)?value:Buffer.from(value,"latin1");
function packed(value){const b=bytes(value),out=Buffer.alloc(Math.ceil(b.length/4)*4);b.copy(out);return out;}
function words(buffer){return Array.from({length:buffer.length/4},(_,i)=>buffer.readUInt32LE(4*i));}
function frame(value,capacity=48+Math.ceil(bytes(value).length/4),n=bytes(value).length){
  const payload=packed(value),header=Buffer.alloc(24);
  header.writeBigInt64LE(BigInt(capacity));header.writeBigInt64LE(BigInt(payload.length/4),8);header.writeBigInt64LE(BigInt(n),16);
  return Buffer.concat([header,payload]);
}
function observation(output){
  const w=Array.isArray(output)?output.map(Number):words(output),buffer=Buffer.alloc(w.length*4);
  w.forEach((v,i)=>buffer.writeUInt32LE(v,4*i));
  return {status:w[0],consumed:w[1],headerEnd:w[2],body:buffer.subarray(192,192+w[3]),
    methodStart:w[4],methodLength:w[5],targetStart:w[6],targetLength:w[7],minor:w[8],
    headers:w[9],trailers:w[10],hasLength:w[11],length:w[12],hasTransfer:w[13],errorAt:w[14],hosts:w[15],words:w};
}
function model(value,{entry="http1_request",capacity=48+Math.ceil(bytes(value).length/4),dirty=0,n=bytes(value).length}={}){
  return observation(runNativeProgram(program,entry,{s:Array(capacity).fill(BigInt(dirty)),input:words(packed(value)).map(BigInt),n:BigInt(n)}));
}
function launch(value,{entry="http1_request",capacity=48+Math.ceil(bytes(value).length/4),n=bytes(value).length}={}){
  const r=spawnSync(images.get(entry).file,[],{input:frame(value,capacity,n),env:{},timeout:10000,maxBuffer:4*capacity+65536});
  assert.equal(r.error,undefined);assert.equal(r.signal,null);assert.equal(r.status,0,r.stderr.toString());
  assert.equal(r.stdout.length,4*capacity);return observation(r.stdout);
}
function parity(value,settings){const expected=model(value,settings);if(linux)assert.deepEqual(launch(value,settings).words,expected.words);return expected;}
function request(headers=[],body="",method="POST",target="/echo",version="1.1"){
  return Buffer.concat([bytes(`${method} ${target} HTTP/${version}\r\n${headers.join("\r\n")}\r\n\r\n`),bytes(body)]);
}
function chunked(parts,{extensions=[],trailers=[]}={}){
  return Buffer.concat([...parts.flatMap((part,i)=>[bytes(bytes(part).length.toString(16)+(extensions[i]??"")+"\r\n"),bytes(part),bytes("\r\n")]),
    bytes("0\r\n"+trailers.map(t=>t+"\r\n").join("")+"\r\n")]);
}
function noPayload(result,status){
  assert.equal(result.status,status);assert.equal(result.consumed,0);assert.equal(result.body.length,0);
  assert.ok(result.words.slice(48).every(v=>v===0),"failed request exposed a partial body");
}
before(()=>{
  if(!linux)return;
  directory=mkdtempSync(join(tmpdir(),"gs-http1-"));
  bundle=compileNativeHttp1();
  for(const [name,artifact] of Object.entries(bundle.artifacts)){
    const file=join(directory,name);assert.equal(artifact.manifest.status,"reproduced");
    writeFileSync(file,artifact.image,{mode:0o700});images.set(name,{...artifact,file});
  }
});
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});

test("GS HTTP framing preserves exact method, target, body and first pipeline boundary",()=>{
  const cases=[
    request(["Host: local"],"","GET","/"),
    request(["Host: local","Content-Length: 5"],"hello"),
    request(["Host: local","cOnTeNt-LeNgTh:\t0005 \t","X-Anything: \x80\xff"],"hello","PATCH","/a?x=%00"),
    request(["Content-Length: 4"],Buffer.from([0,128,255,13]),"POST","/binary","1.0"),
    request(["Host: local","Transfer-Encoding: ChUnKeD"],chunked(["he","llo"])),
    request(["Host: local","Transfer-Encoding: chunked"],chunked([Buffer.from([0,13,10,255]),"tail"],
      {extensions:[";a=token;other=\"quoted \\\" text\"",";flag"],trailers:["X-Receipt: exact"]}))
  ];
  for(const input of cases){
    const r=parity(input);assert.equal(r.status,1);assert.equal(r.consumed,input.length);assert.equal(r.hosts,r.minor);
    const actualMethod=input.subarray(r.methodStart,r.methodStart+r.methodLength).toString(),
      actualTarget=input.subarray(r.targetStart,r.targetStart+r.targetLength).toString();
    assert.match(input.toString("latin1"),new RegExp("^"+actualMethod+" "));
    assert.equal(actualTarget,input.toString("latin1").split(" ")[1]);
    const pipelined=parity(Buffer.concat([input,bytes("GET /next HTTP/1.1\r\nHost: next\r\n\r\n")]));
    assert.equal(pipelined.consumed,input.length);assert.deepEqual(pipelined.body,r.body);
    assert.deepEqual(model(input,{dirty:0xffffffff}).words,r.words,"scratch contents changed GS semantics");
  }
  assert.deepEqual(parity(cases[1]).body,bytes("hello"));
  assert.deepEqual(parity(cases[5]).body,Buffer.from([0,13,10,255,116,97,105,108]));
  assert.equal(parity(cases[5]).trailers,1);
  const leading=parity(Buffer.concat([bytes("\r\n\r\n"),cases[0]]));assert.equal(leading.methodStart,4);assert.equal(leading.status,1);
});

test("GS HTTP combines identical Content-Length values without rounded integers or wraparound",()=>{
  for(const h of [["Content-Length: 5, 05,0005"],["Content-Length: 5","Content-Length:\t5"],["Content-Length: 0000000000000000000000005"]]){
    const r=parity(request(["Host: local",...h],"hello"));assert.equal(r.status,1);assert.equal(r.length,5);assert.equal(r.body.toString(),"hello");
  }
  for(const h of ["5,6","5,","+5","-1","5 5","0x5","","\t",",5","5.0"])
    noPayload(parity(request(["Host: local","Content-Length: "+h],"hello")),2);
  noPayload(parity(request(["Host: local","Content-Length: 5","Content-Length: 6"],"hello!")),2);
  for(const length of ["4294967296","99999999999999999999"])
    noPayload(parity(request(["Host: local","Content-Length: "+length])),6);
  for(const length of ["2147483648","4294967295"]){
    const r=parity(request(["Host: local","Content-Length: "+length]),{entry:"http1_head",capacity:48});
    assert.equal(r.status,1);assert.equal(r.length,Number(length));
  }
});

test("GS HTTP rejects ambiguous framing, malformed header boundaries and control bytes",()=>{
  const invalid=[
    "GET / HTTP/1.1\r\n\r\n","GET / HTTP/1.1\nHost: x\n\n",
    "GET / HTTP/1.1\rXHost: x\r\n\r\n","GET / HTTP/1.1\r\nHost : x\r\n\r\n",
    "GET / HTTP/1.1\r\n Host: x\r\n\r\n","GET / HTTP/1.1\r\nHost:x\r\n\tcontinuation\r\n\r\n",
    "GET / HTTP/1.2\r\nHost:x\r\n\r\n","GET / HTTP/1.10\r\nHost:x\r\n\r\n",
    "GET  / HTTP/1.1\r\nHost:x\r\n\r\n","GE(T / HTTP/1.1\r\nHost:x\r\n\r\n",
    "GET / HTTP/1.1\r\nHost:x\r\nHost:y\r\n\r\n",
    "GET / HTTP/1.1\r\nHost:x\r\nX:\0\r\n\r\n",
    "GET / HTTP/1.1\r\nHost:x\r\nX:\x7f\r\n\r\n"
  ];
  for(const input of invalid)noPayload(parity(input),2);
  for(const te of ["chunked,chunked","chunked, gzip","","identity","chunked;bad=1"])
    noPayload(parity(request(["Host:x","Transfer-Encoding: "+te],"0\r\n\r\n")),2);
  noPayload(parity(request(["Host:x","Transfer-Encoding: chunked","Content-Length: 0"],"0\r\n\r\n")),2);
  noPayload(parity(request(["Host:x","Transfer-Encoding: chunked"],"0\r\n\r\n","POST","/","1.0")),2);
  for(const te of ["gzip,chunked","gzip;level=1,chunked"])
    noPayload(parity(request(["Host:x","Transfer-Encoding: "+te],"0\r\n\r\n")),4);
});

test("GS chunk decoder validates extensions, binary data and trailers without partial publication",()=>{
  const raw=Buffer.from(Array.from({length:256},(_,i)=>i));
  for(const extension of ["",";flag",";a=b"," ; a = b; c=\"d\"",";quoted=\"\\\"\\\\\x80\t \""]){
    const wire=chunked([raw],{extensions:[extension],trailers:["X-End: yes"]});
    const r=parity(wire,{entry:"http1_chunk_decode"});assert.equal(r.status,1);assert.equal(r.consumed,wire.length);
    assert.deepEqual(r.body,raw);assert.equal(r.trailers,1);
  }
  const invalid=["z\r\n","-1\r\n","+1\r\n","1;\r\n","1;x=\r\n","1;x=\"a\r\nb\"\r\n",
    "1 ;\r\n","1;x=()\r\n","1\rXa\r\n0\r\n\r\n","1\r\naX\n0\r\n\r\n",
    "1\r\na\rX0\r\n\r\n","0\r\nContent-Length: 9\r\n\r\n","0\r\nTransfer-Encoding: chunked\r\n\r\n",
    "0\r\nHost: other\r\n\r\n","0\r\n Folded: a\r\n\r\n","0\r\nX:\0\r\n\r\n"];
  for(const wire of invalid)noPayload(parity(wire,{entry:"http1_chunk_decode"}),2);
  noPayload(parity("100000000\r\n",{entry:"http1_chunk_decode"}),6);
  const changed=bytes("4\r\ngood\r\n1\r\nbX\n0\r\n\r\n");noPayload(parity(changed,{entry:"http1_chunk_decode"}),2);
});

test("every truncated valid request is incomplete and publishes no body",()=>{
  const cases=[request(["Host: local","Content-Length: 5"],"hello"),
    request(["Host: local","Transfer-Encoding: chunked"],chunked(["hello"],{trailers:["X-End: done"]}))];
  for(const value of cases)for(let n=0;n<value.length;n++){
    const fragment=value.subarray(0,n),r=linux?launch(fragment):model(fragment);
    noPayload(r,3);assert.equal(r.errorAt,n);
    if(n%13===0)assert.deepEqual(model(fragment).words,r.words);
  }
});

test("body arenas report exact capacity and do not expose packed padding or following messages",()=>{
  for(const count of [0,1,3,4,5,7,8,9]){
    const body=Buffer.alloc(count,255),message=request(["Host:x","Content-Length: "+count],body);
    const capacity=48+Math.ceil(count/4),r=parity(message,{capacity});assert.equal(r.status,1);assert.deepEqual(r.body,body);
    if(count)noPayload(parity(message,{capacity:capacity-1}),5);
    const chunk=chunked(count?[body]:[]),c=parity(chunk,{entry:"http1_chunk_decode",capacity});
    assert.equal(c.status,1);assert.deepEqual(c.body,body);
    if(count)noPayload(parity(chunk,{entry:"http1_chunk_decode",capacity:capacity-1}),5);
    const padded=Buffer.concat([message,Buffer.from([255,255,255])]);
    assert.deepEqual(parity(padded,{capacity,n:message.length}).words,r.words);
  }
});

test("native HTTP preserves counts and packed body lanes across 16-bit boundaries",{skip:!linux},()=>{
  for(const count of [65535,65536,65537,131073]){
    const payload=Buffer.from(Array.from({length:count},(_,i)=>(i*29+7)&255));
    const wire=request(["Host:x","Content-Length: "+count],payload),r=launch(wire,{capacity:48+Math.ceil(count/4)});
    assert.equal(r.status,1);assert.equal(r.length,count);assert.equal(r.consumed,wire.length);assert.deepEqual(r.body,payload);
    const chunks=chunked([payload.subarray(0,17),payload.subarray(17)]),c=launch(chunks,{entry:"http1_chunk_decode",capacity:48+Math.ceil(count/4)});
    assert.equal(c.status,1);assert.equal(c.consumed,chunks.length);assert.deepEqual(c.body,payload);
  }
  const header=request(["Host:x","X-Long: "+"z".repeat(65537)]),r=launch(header,{entry:"http1_head",capacity:48});
  assert.equal(r.status,1);assert.equal(r.consumed,header.length);assert.equal(r.headers,2);
});

test("native HTTP admits only complete binary transport geometry",{skip:!linux},()=>{
  const input=request(["Host:x"]),good=frame(input);
  for(const wire of [good.subarray(0,7),good.subarray(0,23),good.subarray(0,-1)]){
    const r=spawnSync(images.get("http1_request").file,[],{input:wire,env:{},timeout:10000});
    assert.equal(r.status,2);assert.equal(r.stdout.length,0);
  }
  for(const [capacity,n] of [[47,input.length],[48,-1],[48,input.length+100],[48,4294967296]]){
    const r=spawnSync(images.get("http1_request").file,[],{input:frame(input,capacity,n),env:{},timeout:10000});
    assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  }
});

test("fragmented pipe input produces the same standalone native result",{skip:!linux},async()=>{
  const value=request(["Host:x","Transfer-Encoding: chunked"],chunked(["one","two"])),wire=frame(value),out=[];
  const child=spawn(images.get("http1_request").file,[],{env:{},stdio:["pipe","pipe","pipe"]});
  const exited=once(child,"close");child.stdout.on("data",b=>out.push(b));
  for(let i=0;i<wire.length;i+=3){child.stdin.write(wire.subarray(i,i+3));await new Promise(resolve=>setImmediate(resolve));}
  child.stdin.end();const [code,signal]=await exited;assert.equal(code,0);assert.equal(signal,null);
  assert.deepEqual(observation(Buffer.concat(out)).words,model(value).words);
});

async function nodeObservation(input){
  let resolveResult,rejectResult;const result=new Promise((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
  const server=createServer((req,res)=>{const payload=[];req.on("data",b=>payload.push(b));req.on("error",rejectResult);req.on("end",()=>{
    resolveResult({method:req.method,target:req.url,minor:Number(req.httpVersionMinor),body:Buffer.concat(payload),trailers:req.rawTrailers.length/2});res.end();
  });});
  server.on("clientError",(error,socket)=>{socket.destroy();rejectResult(error);});
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const client=createConnection({host:"127.0.0.1",port:server.address().port});client.on("error",rejectResult);client.resume();
  client.end(input);const timer=setTimeout(()=>rejectResult(new Error("HTTP oracle deadline")),5000);
  try{return await result;}finally{clearTimeout(timer);client.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
test("independent Node HTTP parser agrees on generated valid wire requests",{skip:!linux},async()=>{
  let seed=0x19780515;const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let i=0;i<32;i++){
    const payload=Buffer.from(Array.from({length:next()%257},()=>next()&255)),split=payload.length?1+next()%payload.length:0;
    const chunks=payload.length?[payload.subarray(0,split),...(split<payload.length?[payload.subarray(split)]:[])]:[];
    const headers=["Host: localhost","Connection: close",i%2?"Transfer-Encoding: chunked":"Content-Length: "+payload.length];
    const body=i%2?chunked(chunks,{extensions:[";note=\"test\""],trailers:["X-Result: done"]}):payload;
    const input=request(headers,body,i%3?"POST":"PATCH","/echo?case="+i),oracle=await nodeObservation(input),r=launch(input);
    assert.equal(r.status,1);assert.equal(r.consumed,input.length);assert.equal(r.minor,oracle.minor);assert.equal(r.trailers,oracle.trailers);
    assert.equal(input.subarray(r.methodStart,r.methodStart+r.methodLength).toString(),oracle.method);
    assert.equal(input.subarray(r.targetStart,r.targetStart+r.targetLength).toString(),oracle.target);assert.deepEqual(r.body,oracle.body);
  }
});

test("native HTTP images rebuild exactly and independent replay detects changed machine bytes",{skip:!linux},()=>{
  for(const [name,artifact] of images){
    const {entry}=targets[name],settings=verificationOptions(targets[name]);
    assert.deepEqual(compileNativeLinuxExecutable(program,entry,settings).image,artifact.image);
    const changed=Buffer.from(artifact.image);changed[changed.length-9]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(program,entry,changed,settings));
  }
});


function entryFrame(entry,args){
  const fn=program.functions.find(f=>f.name===entry),regions=fn.parameters.filter(p=>p.type==="ints"),
    scalars=fn.parameters.filter(p=>p.type!=="ints"),header=Buffer.alloc(8*(regions.length+scalars.length));
  const values=[...regions.map(p=>args[p.name].length),...scalars.map(p=>p.type==="bool"?(args[p.name]?1:0):args[p.name])];
  values.forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*i));
  return Buffer.concat([header,...regions.slice(1).map(p=>{const data=Buffer.alloc(args[p.name].length*4);
    args[p.name].forEach((v,i)=>data.writeUInt32LE(Number(v),4*i));return data;})]);
}
function entryRun(name,args){
  const r=spawnSync(images.get(name).file,[],{input:entryFrame(targets[name].entry,args),env:{},timeout:10000,maxBuffer:args.s.length*4+65536});
  assert.equal(r.error,undefined);assert.equal(r.signal,null);return r;
}
function entryParity(name,args){
  const expected=observation(runNativeProgram(program,name,args));
  if(linux){const actual=entryRun(name,args);assert.equal(actual.status,0);assert.deepEqual(observation(actual.stdout).words,expected.words);}
  return expected;
}
const packedWords=value=>words(packed(value)).map(BigInt);
function lookup(input,key,occurrence=0){
  return entryParity("http1_header",{s:Array(48).fill(0n),input:packedWords(input),key:packedWords(key),
    n:BigInt(bytes(input).length),keyBytes:BigInt(bytes(key).length),occurrence:BigInt(occurrence)});
}
function responseArgs(body,headers="",{n=bytes(body).length,status=200,head=false,connect=false,capacity=48+Math.ceil((bytes(body).length+bytes(headers).length+64)/4)}={}){
  return {s:Array(capacity).fill(0n),body:packedWords(body),headers:packedWords(headers),n:BigInt(n),
    headerBytes:BigInt(bytes(headers).length),status:BigInt(status),head,connect};
}

test("GS header selection returns exact borrowed spans with explicit repeated-field occurrence",()=>{
  const input=request(["Host: local","X-Value: first  \t","x-value:\t second\tvalue  ","X-VALUE:\t  ","X-Value-Other: absent"],"following bytes","GET");
  for(const key of ["X-Value","x-value","X-VALUE"]){
    for(const [index,value] of ["first","second\tvalue",""].entries()){
      const r=lookup(input,key,index),w=r.words;assert.equal(r.status,1);assert.equal(w[40],3);assert.equal(w[43],1);
      assert.equal(input.subarray(w[41],w[41]+w[42]).toString(),value);assert.equal(r.body.length,0);
    }
    const missing=lookup(input,key,3).words;assert.deepEqual(missing.slice(40,44),[3,0,0,0]);
  }
  assert.deepEqual(lookup(input,"missing").words.slice(40,44),[0,0,0,0]);
  assert.equal(lookup(input,"host").words[43],1);
  for(const key of ["","x bad","x:value","\xff"])noPayload(lookup(input,key),2);
  const lateBad=request(["Host:x","X-Value: good","Content-Length: 1","Content-Length: 2"],"xx");
  const rejected=lookup(lateBad,"X-Value");noPayload(rejected,2);assert.equal(rejected.words[43],0);
});

test("GS response encoder emits exact binary HTTP with one canonical content length",()=>{
  for(const body of [Buffer.alloc(0),bytes("hello"),Buffer.from(Array.from({length:256},(_,i)=>i))]){
    const headers="Content-Type: application/octet-stream\r\nX-Tag: one\r\nX-Tag: two\r\n",
      args=responseArgs(body,headers),r=entryParity("http1_response",args);
    const expected=Buffer.concat([bytes("HTTP/1.1 200 \r\nContent-Length: "+body.length+"\r\n"+headers+"\r\n"),body]);
    assert.equal(r.status,1);assert.equal(r.consumed,192);assert.deepEqual(r.body,expected);assert.equal(r.headerEnd,expected.length-body.length);
    if(linux){const wire=entryRun("http1_response_wire",args);assert.equal(wire.status,0);assert.deepEqual(wire.stdout,expected);}
    args.s=Array(48+Math.ceil(expected.length/4)).fill(0xffffffffn);
    assert.deepEqual(entryParity("http1_response",args).body,expected);
    args.s.pop();noPayload(entryParity("http1_response",args),5);
    if(linux){const wire=entryRun("http1_response_wire",args);assert.equal(wire.status,3);assert.equal(wire.stdout.length,0);}
  }
});

test("response encoder preserves HEAD and status-specific framing and exact 32-bit decimal values",()=>{
  const numbers=[0,1,9,10,99,100,999,1000,65535,65536,65537,999999999,1000000000,2147483648,4294967295];
  for(const n of numbers){
    const r=entryParity("http1_response",responseArgs("","",{n,head:true}));
    assert.equal(r.status,1);assert.equal(r.body.toString(),"HTTP/1.1 200 \r\nContent-Length: "+n+"\r\n\r\n");
    const notModified=entryParity("http1_response",responseArgs("","",{n,status:304}));
    assert.equal(notModified.body.toString(),"HTTP/1.1 304 \r\nContent-Length: "+n+"\r\n\r\n");
  }
  for(const status of [100,103,199,204]){
    const r=entryParity("http1_response",responseArgs("","",{status}));
    assert.equal(r.status,1);assert.equal(r.body.toString(),"HTTP/1.1 "+status+" \r\n\r\n");
    noPayload(entryParity("http1_response",responseArgs("x","",{status})),2);
  }
  const tunnel=entryParity("http1_response",responseArgs("","",{status:200,connect:true}));
  assert.equal(tunnel.body.toString(),"HTTP/1.1 200 \r\n\r\n");
  noPayload(entryParity("http1_response",responseArgs("x","",{status:200,connect:true})),2);
  const failedConnect=entryParity("http1_response",responseArgs("error","",{status:407,connect:true}));
  assert.equal(failedConnect.body.toString(),"HTTP/1.1 407 \r\nContent-Length: 5\r\n\r\nerror");
  noPayload(entryParity("http1_response",responseArgs("x","",{status:205})),2);
});

test("response headers cannot alter generated framing or publish malformed lines",()=>{
  for(const headers of ["Content-Length: 2\r\n","tRaNsFeR-EnCoDiNg: chunked\r\n","\r\n","X: x\n","X: unfinished",
    "X : value\r\n"," Folded: value\r\n","X: a\0b\r\n","X: a\x7fb\r\n","X: a\r\n\r\nY: b\r\n"]){
    const args=responseArgs("payload",headers);noPayload(entryParity("http1_response",args),2);
    if(linux){const wire=entryRun("http1_response_wire",args);assert.equal(wire.status,3);assert.equal(wire.stdout.length,0);}
  }
});

test("fresh native HTTP publication pins source identity and preserves prior output",{skip:!linux},()=>{
  const destination=join(directory,"published"),receipt=publishNativeHttp1(destination,bundle);
  assert.equal(receipt.sourceHash,bundle.sourceHash);assert.equal(Object.keys(receipt.receipts).length,Object.keys(targets).length);
  const marker=readFileSync(join(destination,"manifest.json"));
  assert.throws(()=>publishNativeHttp1(destination,bundle),{code:"EEXIST"});
  assert.deepEqual(readFileSync(join(destination,"manifest.json")),marker);
  const damaged={...bundle,artifacts:{...bundle.artifacts,http1_head:{...bundle.artifacts.http1_head,image:Buffer.from(bundle.artifacts.http1_head.image)}}};
  damaged.artifacts.http1_head.image[200]^=1;
  assert.throws(()=>publishNativeHttp1(join(directory,"bad-publication"),damaged));
  assert.throws(()=>readFileSync(join(directory,"bad-publication","manifest.json")),{code:"ENOENT"});
});


function textArgs(input,bodyBytes,capacity=48+bodyBytes+Math.ceil(bodyBytes/4)){
  return {s:Array(capacity).fill(0n),input:packedWords(input),n:BigInt(bytes(input).length)};
}
function textFailure(result,status){
  assert.equal(result.status,status);assert.equal(result.words[2],0);
  assert.ok(result.words.slice(48).every(v=>v===0));
}
test("native text ingress reuses GS Unicode across arbitrary HTTP chunk boundaries",()=>{
  const texts=["","ASCII\0tail","\u041f\u0440\u0438\u0432\u0435\u0442, \u4e16\u754c","\ud83d\ude80e\u0301\ufeff","\u007f\u0080\u07ff\u0800\uffff\udbff\udfff"];
  for(const text of texts){
    const body=Buffer.from(text,"utf8"),fixed=request(["Host:x","Content-Length: "+body.length],body),
      utf16=Buffer.from(text,"utf16le"),expected=Array.from({length:utf16.length/2},(_,i)=>utf16.readUInt16LE(2*i));
    const wires=[fixed];
    for(let split=1;split<body.length;split++)wires.push(request(["Host:x","Transfer-Encoding: chunked"],chunked([body.subarray(0,split),body.subarray(split)])));
    if(!body.length)wires.push(request(["Host:x","Transfer-Encoding: chunked"],chunked([])));
    for(const wire of wires){
      const args=textArgs(wire,body.length),r=entryParity("http1_text_body",args);
      assert.equal(r.status,1);assert.equal(r.words[1],48);assert.equal(r.words[2],expected.length);
      assert.deepEqual(r.words.slice(48,48+r.words[2]),expected);assert.ok(r.words.slice(48+r.words[2]).every(v=>v===0));
      assert.equal(r.words[33],wire.length);assert.equal(r.words[35],body.length);
      if(linux){const raw=entryRun("http1_utf16le",args);assert.equal(raw.status,0);assert.deepEqual(raw.stdout,utf16);}
    }
  }
});

test("native HTTP text rejects malformed UTF-8 without replacement or partial code units",()=>{
  const invalid=[[0x80],[0xc0,0x80],[0xc1,0xbf],[0xe0,0x80,0x80],[0xed,0xa0,0x80],
    [0xf0,0x80,0x80,0x80],[0xf4,0x90,0x80,0x80],[0xf5,0x80,0x80,0x80],[0xff],[0xc2],[0xe2,0x82],[0xf0,0x9f,0x9a],[0xe2,65,0x80]];
  for(const tail of invalid){
    const body=Buffer.from([65,66,...tail]),wire=request(["Host:x","Transfer-Encoding: chunked"],chunked([body.subarray(0,2),body.subarray(2)])),args=textArgs(wire,body.length);
    assert.throws(()=>new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(body));
    const result=entryParity("http1_text_body",args);textFailure(result,7);assert.ok(result.words[26]>=2&&result.words[26]<=body.length);
    if(linux){const raw=entryRun("http1_utf16le",args);assert.equal(raw.status,3);assert.equal(raw.stdout.length,0);}
  }
  const input=request(["Host:x","Content-Length: 3"],"abc");
  textFailure(entryParity("http1_text_body",textArgs(input,3,51)),5);
  const incomplete=input.subarray(0,-1);textFailure(entryParity("http1_text_body",textArgs(incomplete,3)),3);
  const malformed=request(["Host:x","Content-Length: 3","Content-Length: 4"],"abcd");
  textFailure(entryParity("http1_text_body",textArgs(malformed,4)),2);
});

test("text ingress has no 16-bit count truncation and clears its temporary packed source",{skip:!linux},()=>{
  for(const count of [65535,65536,65537]){
    const body=Buffer.alloc(count,65),input=request(["Host:x","Content-Length: "+count],body),args=textArgs(input,count),r=entryRun("http1_text_body",args);
    assert.equal(r.status,0);const w=words(r.stdout);assert.equal(w[0],1);assert.equal(w[2],count);
    assert.ok(w.slice(48,48+count).every(v=>v===65));assert.ok(w.slice(48+count).every(v=>v===0));
    const packedResult=entryRun("http1_utf16le",args);assert.equal(packedResult.status,0);assert.equal(packedResult.stdout.length,2*count);
    assert.deepEqual(packedResult.stdout,Buffer.from("A".repeat(count),"utf16le"));
  }
});

test("HTTP semantics agree between GS evaluation, portable WASM and native ELF",()=>{
  const input=request(["Host:x","Transfer-Encoding: chunked"],chunked(["hello","\0\xff"])),
    unicode=Buffer.from("\u4e16\u754c\ud83d\ude80","utf8"),textInput=request(["Host:x","Content-Length: "+unicode.length],unicode);
  const cases=[
    ["http1_head",{s:Array(48).fill(0n),input:packedWords(input),n:BigInt(input.length)}],
    ["http1_request",{s:Array(52).fill(0n),input:packedWords(input),n:BigInt(input.length)}],
    ["http1_header",{s:Array(48).fill(0n),input:packedWords(input),key:packedWords("host"),n:BigInt(input.length),keyBytes:4n,occurrence:0n}],
    ["http1_response",responseArgs("body","Content-Type: text/plain\r\n")],
    ["http1_text_body",textArgs(textInput,unicode.length)]
  ];
  for(const [entry,args] of cases){
    const plan=linuxRegionPlan(program,entry,targets[entry].regionOptions),compiled=compileNativeRecordBuffer(plan.projected,{...plan.options,target:"wasm"}),
      memory=new WebAssembly.Memory({initial:2}),run=new WebAssembly.Instance(new WebAssembly.Module(compiled.bytes),{env:{memory}}).exports,
      f=program.functions.find(f=>f.name===entry),regions=f.parameters.filter(p=>p.type==="ints"),scalars=f.parameters.filter(p=>p.type!=="ints");
    const parameters=[];let offset=64;
    for(const p of regions){const values=args[p.name];parameters.push(values.length,offset);
      const view=new Uint32Array(memory.buffer,offset,values.length);view.set(values.map(Number));offset+=4*values.length+64;}
    for(const p of scalars)parameters.push(p.type==="bool"?Number(args[p.name]):BigInt(args[p.name]));
    const original=Buffer.from(new Uint8Array(memory.buffer));assert.equal(run[plan.guardName](...parameters),1);
    run[entry](...parameters);const w=Array.from(new Uint32Array(memory.buffer,64,args.s.length));
    assert.deepEqual(w,runNativeProgram(program,entry,args).map(Number));
    assert.deepEqual(Buffer.from(memory.buffer).subarray(64+4*args.s.length),original.subarray(64+4*args.s.length),"borrowed regions or guard bytes changed");
    if(linux){const result=entryRun(entry,args);assert.equal(result.status,0);assert.deepEqual(words(result.stdout),w);}
  }
});

test("deterministic malformed-wire mutations retain native/evaluator parity and failure atomicity",{skip:!linux},()=>{
  const original=request(["Host:x","Transfer-Encoding: chunked"],chunked(["body"],{extensions:[";x=\"quoted\""],trailers:["X-End: ok"]}));
  let seed=0xd00d1234;const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let i=0;i<192;i++){
    const wire=Buffer.from(original),index=next()%wire.length;wire[index]=next()&255;
    const result=parity(wire);
    if(result.status!==1)noPayload(result,result.status);
    else{assert.ok(result.consumed<=wire.length);assert.ok(result.headerEnd<=result.consumed);}
  }
});


function jsonIngress(input,body,{capacity=Math.max(64+Math.ceil(body.length/4),32+10*(body.length+1)+Math.ceil(body.length/4)),dirty=0n,nativeOnly=false}={}){
  const args={s:Array(capacity).fill(dirty),input:packedWords(input),n:BigInt(input.length)};
  let expected=nativeOnly?null:runNativeProgram(program,"http1_json",args).map(Number);
  if(linux){
    const header=Buffer.alloc(24),payload=Buffer.alloc(args.input.length*8);
    header.writeBigInt64LE(BigInt(capacity));header.writeBigInt64LE(BigInt(args.input.length),8);header.writeBigInt64LE(args.n,16);
    args.input.forEach((v,i)=>payload.writeBigInt64LE(v,8*i));
    const actual=spawnSync(images.get("http1_json").file,[],{input:Buffer.concat([header,payload]),env:{},timeout:10000,maxBuffer:8*capacity+65536});
    assert.equal(actual.error,undefined);assert.equal(actual.signal,null);assert.equal(actual.status,0);
    const values=Array.from({length:actual.stdout.length/8},(_,i)=>Number(actual.stdout.readBigInt64LE(i*8)));
    if(expected)assert.deepEqual(values,expected);else expected=values;
  }
  assert.ok(expected);return expected;
}
function jsonRetainedBody(s){
  const n=s.at(-13),base=s[15],raw=Buffer.alloc(4*Math.ceil(n/4));
  for(let i=0;i<raw.length/4;i++)raw.writeUInt32LE(s[base+i],4*i);
  return raw.subarray(0,n);
}
test("one GS executable composes HTTP framing and the shared lossless JSON tape",()=>{
  const bodies=["null","0","[]","{}",' {"id":9007199254740993,"id":1e999999,"text":"\\ud800","x":[false,true,null]} ',
    '{"message":"\u041f\u0440\u0438\u0432\u0435\u0442 \u4e16\u754c\ud83d\ude80","ok":true}'];
  for(const text of bodies){
    const body=Buffer.from(text,"utf8"),expected=runNativeProgram(program,"json_parse",{
      s:Array(16+10*(body.length+1)).fill(0n),input:packedWords(body),n:BigInt(body.length)}).map(Number);
    const first=Math.max(1,Math.floor(body.length/2)),wireBody=chunked([body.subarray(0,first),...(first<body.length?[body.subarray(first)]:[])]);
    for(const wire of [request(["Host:x","Content-Length: "+body.length],body),request(["Host:x","Transfer-Encoding: chunked"],wireBody)]){
      const result=jsonIngress(wire,body);assert.equal(result[0],1);assert.deepEqual(result.slice(0,15),expected.slice(0,15));
      assert.deepEqual(result.slice(16,result[13]),expected.slice(16,expected[13]));
      assert.deepEqual(jsonRetainedBody(result),body);assert.equal(result.at(-15),wire.length);assert.equal(result.at(-16),1);
      assert.ok(result.slice(result[13],result[15]).every(v=>v===0));
      assert.deepEqual(jsonIngress(wire,body,{dirty:-1n}),result);
      const pipelined=Buffer.concat([wire,bytes("GET /next HTTP/1.1\r\nHost:y\r\n\r\n")]);
      assert.deepEqual(jsonIngress(pipelined,body),result);
      for(let node=0;node<result[2];node++){
        const offset=16+10*node,kind=result[offset];
        if(kind===4){const lexeme=body.subarray(result[offset+1],result[offset+2]).toString();
          assert.ok(["0","9007199254740993","1e999999"].includes(lexeme),lexeme);}
      }
    }
  }
});

test("combined HTTP/JSON ingress clears provisional nodes and distinguishes framing from JSON errors",()=>{
  for(const body of [bytes('{"early":1} trailing'),bytes('[true,]'),bytes(''),Buffer.from([34,0xed,0xa0,0x80,34])]){
    const wire=request(["Host:x","Content-Length: "+body.length],body),r=jsonIngress(wire,body);
    assert.equal(r[0],2);assert.equal(r[2],0);assert.ok(r.slice(16,-16).every(v=>v===0));assert.equal(r.at(-16),1);
  }
  const body=bytes('{"x":1}'),wire=request(["Host:x","Content-Length: "+body.length],body);
  const short=jsonIngress(wire,body,{capacity:64});assert.equal(short[0],3);assert.equal(short[2],0);assert.ok(short.slice(16,-16).every(v=>v===0));
  const unfinished=jsonIngress(wire.subarray(0,-1),body);assert.equal(unfinished[0],4);assert.equal(unfinished.at(-16),3);assert.equal(unfinished[2],0);
  const bad=request(["Host:x","Content-Length: 7","Transfer-Encoding: chunked"],body),ambiguous=jsonIngress(bad,body);
  assert.equal(ambiguous[0],4);assert.equal(ambiguous.at(-16),2);assert.ok(ambiguous.slice(16,-16).every(v=>v===0));
});

test("compact JSON arenas preserve overlapping source moves and admit actual node counts",()=>{
  for(const text of ['"'+"z".repeat(257)+'"','{"x":[1,2,3],"text":"'+"a".repeat(259)+'"}',"[[],{},true,false,null,123]"]){
    const body=Buffer.from(text),nodes=Number(runNativeProgram(program,"json_parse",{s:Array(16+10*(body.length+1)).fill(0n),input:packedWords(body),n:BigInt(body.length)})[2]);
    const capacity=Math.max(64,42+10*nodes)+Math.ceil(body.length/4),wire=request(["Host:x","Transfer-Encoding: chunked"],chunked([body.subarray(0,3),body.subarray(3)]));
    const result=jsonIngress(wire,body,{capacity});assert.equal(result[0],1);assert.equal(result[2],nodes);assert.deepEqual(jsonRetainedBody(result),body);
    const short=jsonIngress(wire,body,{capacity:capacity-1});assert.equal(short[0],3);assert.equal(short[2],0);
    assert.equal(short.at(-16),1);assert.equal(short.at(-13),body.length);assert.ok(short.slice(16,-16).every(v=>v===0));
  }
});

test("large JSON strings use compact workspace instead of one node reservation per source byte",{skip:!linux},()=>{
  const body=Buffer.from('"'+"x".repeat(131073)+'"'),wire=request(["Host:x","Content-Length: "+body.length],body),capacity=64+Math.ceil(body.length/4);
  const result=jsonIngress(wire,body,{capacity,nativeOnly:true});
  assert.equal(result[0],1);assert.equal(result[2],1);assert.equal(result[16],3);assert.deepEqual(jsonRetainedBody(result),body);
  assert.equal(result.length,capacity);assert.ok(result.slice(result[13],result[15]).every(v=>v===0));
});

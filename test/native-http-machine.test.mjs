import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawn,spawnSync} from "node:child_process";
import net from "node:net";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxRegions} from "../src/native-machine-linux-regions.mjs";
import {compileNativeLinuxHttp,verifyNativeLinuxHttp,nativeHttpRuntimeSource} from "../src/native-machine-linux-http.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const activation="/usr/bin/systemd-socket-activate";
const example=readFileSync(new URL("../examples/native-http-service.gs",import.meta.url),"utf8");
const parser=compileNative(nativeHttpRuntimeSource());
const app=compileNative(nativeHttpRuntimeSource()+"\n"+example.replace(/^import\s+std\/[^\n]*\n?/gm,""));
const words=bytes=>{const b=Buffer.alloc(Math.ceil(bytes.length/4)*4);Buffer.from(bytes).copy(b);return Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(i*4)));};
const bytes=values=>{const b=Buffer.alloc(values.length*4);values.forEach((v,i)=>b.writeUInt32LE(Number(v),i*4));return b;};
const zero=n=>Array(n).fill(0n);
const word=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b;};
const parse=(raw,state=zero(320),n=raw.length)=>runNativeProgram(parser,"http_server_feed",{s:state,input:words(raw),n:BigInt(n)});
const body=(s,raw)=>{const out=runNativeProgram(parser,"http_body",{s:zero(8+Math.ceil(raw.length/4)),input:words(raw),metadata:s});assert.equal(out[0],1n);return bytes(out).subarray(32,32+Number(out[2]));};
const httpCode=raw=>Number(runNativeProgram(parser,"http_server_status",{request:parse(raw),input:words(raw),bodyLimit:1024n}));
const request=(headers="",body="",line="POST /echo HTTP/1.1")=>Buffer.concat([
  Buffer.from(line+"\r\nHost: local\r\n"+headers+"\r\n"),Buffer.from(body)]);
const temporary=async fn=>{const dir=mkdtempSync(join(tmpdir(),"gs-http-test-"));try{return await fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}};
function launch(file,input){const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:8*1024*1024});assert.equal(r.status,0,r.error?.message??String(r.signal)+String(r.stderr));return r.stdout;}
function response(raw){const end=raw.indexOf("\r\n\r\n");assert.ok(end>=0,String(raw));const lines=raw.subarray(0,end).toString().split("\r\n");return {status:Number(lines[0].split(" ")[1]),headers:Object.fromEntries(lines.slice(1).map(s=>{const at=s.indexOf(":");return [s.slice(0,at).toLowerCase(),s.slice(at+1).trim()];})),body:raw.subarray(end+4)};}
const invalid=[
  ["Content-Length: 1\r\nContent-Length: 2\r\n",400],
  ["Content-Length: 1, 2\r\n",400],["Content-Length: +1\r\n",400],["Content-Length: -1\r\n",400],
  ["Content-Length: \r\n",400],["Content-Length: 1 0\r\n",400],["Content-Length: 1,\r\n",400],
  ["Content-Length: 99999999999999999999\r\n",413],
  ["Transfer-Encoding: chunked\r\nContent-Length: 0\r\n",400],
  ["Transfer-Encoding: chunked, chunked\r\n",501],["Transfer-Encoding: chunked, gzip\r\n",501],
  ["Transfer-Encoding: gzip\r\n",501],["Transfer-Encoding: gzip, chunked\r\n",501],
  ["Transfer-Encoding: ,chunked\r\n",501],["Transfer-Encoding: chunked,\r\n",501],
  ["Transfer-Encoding: \r\n",501],["Host: other\r\n",400],
  ["X-Test : value\r\n",400],[" folded: value\r\n",400],["X-Test: a\u0000b\r\n",400],
  ["Expect: other\r\n",417],["Expect: 100-continue extra\r\n",417]
];

test("GS HTTP framing admits exact lengths and rejects ambiguous request boundaries",()=>{
  for(const [headers,status] of invalid)assert.equal(httpCode(request(headers)),status,headers);
  for(const headers of ["Content-Length: 5\r\n","cOnTeNt-LeNgTh:\t005 \t\r\n","Content-Length: 5, 5\r\n","Content-Length: 5\r\nContent-Length: 5\r\n"]){
    const raw=request(headers,"hello"),s=parse(raw);assert.equal(s[0],1n);assert.equal(s[1],BigInt(raw.length));assert.equal(body(s,raw).toString(),"hello");
  }
  for(const raw of ["GET / HTTP/1.1\r\n\r\n","GET / HTTP/1.1\r\nHost:\r\n\r\n","GET / HTTP/1.1\r\nHost: a b\r\n\r\n","GET / HTTP/1.1\nHost: a\n\n"])
    assert.equal(httpCode(Buffer.from(raw)),400,raw);
  assert.equal(parse(Buffer.from("GET / HTTP/1.0\r\n\r\n"))[0],1n);
  assert.equal(httpCode(Buffer.from("GET / HTTP/1.2\r\nHost: a\r\n\r\n")),400);
});

test("GS HTTP chunked decoding handles binary bytes, quoted extensions and trailers",()=>{
  const payload=Buffer.from([0,1,13,10,127,128,255]);
  const chunked=Buffer.concat([Buffer.from('7; key="a\\\"b"; flag\r\n'),payload,Buffer.from("\r\n0\r\nX-Checksum: value\r\n\r\n")]);
  const raw=request("Transfer-Encoding: Chunked\r\n",chunked),s=parse(raw);assert.equal(s[0],1n);assert.deepEqual(body(s,raw),payload);
  for(const malformed of ["x\r\n","1;\r\na\r\n0\r\n\r\n","1; k=\r\na\r\n0\r\n\r\n","1; k=\"x\r\na\r\n0\r\n\r\n","1\r\naX\n0\r\n\r\n","0\r\nContent-Length: 0\r\n\r\n"])
    assert.equal(httpCode(request("Transfer-Encoding: chunked\r\n",malformed)),400,malformed);
  assert.equal(httpCode(request("Transfer-Encoding: chunked\r\n","fffffff\r\n")),413);
});

test("incremental GS parser consumes each byte once and leaves the next request untouched",()=>{
  const raws=[request("Content-Length: 5\r\n","hello"),request("Transfer-Encoding: chunked\r\n","2\r\nhe\r\n3\r\nllo\r\n0\r\n\r\n")];
  for(const raw of raws){let s=zero(128);for(let n=0;n<=raw.length;n++){s=parse(raw.subarray(0,n),s);assert.equal(s[0],n===raw.length?1n:0n);assert.equal(s[1],BigInt(n));}assert.equal(body(s,raw).toString(),"hello");
    const pipelined=Buffer.concat([raw,Buffer.from("GET / HTTP/1.1\r\nHost: a\r\n\r\n")]);assert.equal(parse(pipelined)[1],BigInt(raw.length));
  }
});

test("native parser ELF matches every fragmented prefix and malformed frame",{skip:!linux},()=>temporary(async dir=>{
  const image=compileNativeLinuxRegions(parser,"http_server_feed",{kind:"u32",entryDomains:{n:[0,65536]},isolate:true}).image;
  const file=join(dir,"parser.elf");writeFileSync(file,image,{mode:0o700});
  function native(raw,s=zero(320)){
    const b=words(raw),input=Buffer.concat([word(s.length),word(b.length),word(raw.length),bytes(s),bytes(b)]);
    return words(launch(file,input));
  }
  const raw=request("Transfer-Encoding: chunked\r\nExpect: 100-continue\r\n","3;x=\"y\"\r\na\u0000b\r\n0\r\nX-End: done\r\n\r\n");
  let s=zero(320),model=s;
  for(let n=0;n<=raw.length;n++){const prefix=raw.subarray(0,n);s=native(prefix,s);model=parse(prefix,model);assert.deepEqual(s,model,"prefix "+n);}
  for(const [headers] of invalid){const raw=request(headers);assert.deepEqual(native(raw),parse(raw),headers);}
  let seed=0x9412;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  for(let i=0;i<60;i++){
    const payload=Buffer.from(Array.from({length:next()%150},()=>next()%256));
    const data=request("Content-Length: "+payload.length+"\r\n",payload);
    assert.deepEqual(native(data),parse(data));
  }
}));

test("GS response builder formats decimal lengths and binary spans without host strings",()=>{
  for(const n of [0,1,9,10,99,100,999,1000,65535,4294967295]){
    const out=runNativeProgram(app,"http1_out_decimal",{out:[1n,64n,0n,...zero(61)],n:BigInt(n)});
    assert.equal(bytes(out).subarray(64,64+Number(out[2])).toString(),String(n));
  }
  const raw=Buffer.from("HEAD /health HTTP/1.1\r\nHost: local\r\n\r\n"),wire=words(raw),req=parse(raw);
  const out=runNativeProgram(app,"native_http_service",{out:zero(256),request:req,wire});
  const r=response(bytes(out).subarray(Number(out[1]),Number(out[1]+out[2])));
  assert.equal(r.status,200);assert.equal(r.headers["content-length"],"26");assert.equal(r.body.length,0);
  const bad=runNativeProgram(app,"http1_reply_literal",{out:zero(256),status:200n,mime:[116n,13n,10n],body:[],head:false});
  assert.equal(bad[0],0n);assert.equal(bad[2],0n);
});

test("complete static HTTP ELF runs with an empty PATH and reproduces canonical bytes",{skip:!linux},()=>temporary(async dir=>{
  const options={transport:"stdio",requestBytes:16384,bodyBytes:8192,responseBytes:16384},a=compileNativeLinuxHttp(example,"native_http_service",options);
  assert.deepEqual(verifyNativeLinuxHttp(example,"native_http_service",a.image,options),a.manifest);
  assert.equal(a.manifest.runtime.node,false);assert.equal(a.manifest.runtime.libc,false);assert.equal(a.manifest.runtime.dynamicLinker,false);
  const mutated=Buffer.from(a.image);mutated[mutated.length-2]^=1;
  assert.throws(()=>verifyNativeLinuxHttp(example,"native_http_service",mutated,options),/differs/);
  const file=join(dir,"service.elf");writeFileSync(file,a.image,{mode:0o700});
  for(const path of ["/","/health","/missing"]){const r=response(launch(file,request("","","GET "+path+" HTTP/1.1")));assert.equal(r.status,path==="/missing"?404:200);assert.equal(r.body.length,Number(r.headers["content-length"]));}
  const payload=Buffer.from(Array.from({length:4093},(_,i)=>i%256));
  assert.deepEqual(response(launch(file,request("Content-Length: "+payload.length+"\r\n",payload))).body,payload);
  assert.deepEqual(response(launch(file,request("Transfer-Encoding: chunked\r\n","3\r\na\u0000b\r\n0\r\n\r\n"))).body,Buffer.from("a\u0000b"));
  assert.equal(response(launch(file,request("Content-Length: 5\r\n","x"))).status,400);
  for(const [headers,status] of invalid)assert.equal(response(launch(file,request(headers))).status,status,headers);
  assert.equal(launch(file,Buffer.alloc(0)).length,0);
}));

test("native HTTP resource geometry and handler ABI are checked before code publication",()=>{
  for(const options of [{requestBytes:NaN},{bodyBytes:-1},{responseBytes:32},{timeoutMs:-1},{transport:"tcp"},{unknown:true},{requestBytes:0x7fffffff,bodyBytes:0x7fffffff,responseBytes:0x7fffffff}])
    assert.throws(()=>compileNativeLinuxHttp(example,"native_http_service",options));
  assert.throws(()=>compileNativeLinuxHttp("fn wrong(out:ints)->ints=out;","wrong"),/handler needs/);
});

async function activated(dir,options={}){
  // Reserve an ephemeral loopback port, then start the canonical activation
  // utility. A bind collision is detected from its actual exit/readiness.
  const reservation=net.createServer();reservation.listen(0,"127.0.0.1");await once(reservation,"listening");
  const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  const a=compileNativeLinuxHttp(example,"native_http_service",{requestBytes:262144,bodyBytes:131072,responseBytes:262144,timeoutMs:500,drainTimeoutMs:50,...options});
  const file=join(dir,"socket.elf");writeFileSync(file,a.image,{mode:0o700});
  const child=spawn(activation,["--listen=127.0.0.1:"+port,"--accept","--inetd",file],{detached:true,env:{PATH:""},stdio:["ignore","ignore","pipe"]});
  const stop=()=>{try{process.kill(-child.pid,"SIGTERM");}catch{}};
  let log="";child.stderr.on("data",b=>{log+=b;});
  try{await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error("activation readiness: "+log)),4000);
    child.on("error",e=>{clearTimeout(timer);reject(e);});child.once("exit",code=>{clearTimeout(timer);reject(Error("activation exit "+code+": "+log));});
    child.stderr.on("data",()=>{if(log.includes("Listening on")){clearTimeout(timer);resolve();}});
  });}catch(e){stop();throw e;}
  return {port,stop,child,manifest:a.manifest};
}
async function exchange(port,parts,{waitForContinue=false,pauseBeforeRead=0}={}){
  const c=net.connect({port,host:"127.0.0.1"}),chunks=[];let continued=false;
  c.setTimeout(4000,()=>c.destroy(Error("HTTP exchange timed out")));
  const result=new Promise((resolve,reject)=>{c.on("data",b=>{
    chunks.push(b);
    if(waitForContinue&&!continued&&Buffer.concat(chunks).includes("100 Continue\r\n\r\n")){continued=true;c.end(parts[1]);}
  });c.on("end",()=>resolve(Buffer.concat(chunks)));c.on("error",reject);});
  await once(c,"connect");
  if(pauseBeforeRead){c.pause();setTimeout(()=>c.resume(),pauseBeforeRead).unref();}
  if(waitForContinue)c.write(parts[0]);
  else{for(const part of parts){c.write(part);if(parts.length>1)await delay(2);}c.end();}
  return result;
}

test("native GS HTTP serves real TCP clients under systemd socket activation",{skip:!linux||!existsSync(activation),timeout:20000},()=>temporary(async dir=>{
  const server=await activated(dir);
  try{
    const r=response(await exchange(server.port,[request("","","GET /health HTTP/1.1")]));
    assert.equal(r.status,200);assert.deepEqual(JSON.parse(r.body),{runtime:"GS",ok:true});
    const raw=request("Transfer-Encoding: chunked\r\n","5\r\nhello\r\n0\r\n\r\n");
    const chunks=Array.from({length:Math.ceil(raw.length/3)},(_,i)=>raw.subarray(3*i,3*i+3));
    assert.equal(response(await exchange(server.port,chunks)).body.toString(),"hello");
    const headers=request("Content-Length: 5\r\nExpect: 100-continue\r\n");
    const continued=await exchange(server.port,[headers,Buffer.from("hello")],{waitForContinue:true});
    assert.ok(continued.subarray(0,25).equals(Buffer.from("HTTP/1.1 100 Continue\r\n\r\n")));
    assert.equal(response(continued.subarray(25)).body.toString(),"hello");
    const payload=Buffer.from(Array.from({length:100003},(_,i)=>i%256));
    assert.deepEqual(response(await exchange(server.port,[request("Content-Length: "+payload.length+"\r\n",payload)],{pauseBeforeRead:30})).body,payload);
    const replies=await Promise.all(Array.from({length:12},(_,i)=>exchange(server.port,[request("Content-Length: 1\r\n",String(i%10))])));
    replies.forEach((r,i)=>assert.equal(response(r).body.toString(),String(i%10)));
  }finally{server.stop();}
}));

test("native HTTP timeouts isolate idle clients and ordinary fetch interoperates",{skip:!linux||!existsSync(activation),timeout:15000},()=>temporary(async dir=>{
  const server=await activated(dir,{timeoutMs:150});
  let idle;
  try{
    idle=net.connect({port:server.port,host:"127.0.0.1"});
    const chunks=[],expired=new Promise((resolve,reject)=>{idle.on("data",b=>chunks.push(b));idle.on("end",()=>resolve(Buffer.concat(chunks)));idle.on("error",reject);});
    await once(idle,"connect");idle.write("POST /echo HTTP/1.1\r\nHost: local\r\nContent-Length: 5\r\n\r\nx");
    const normal=await fetch("http://127.0.0.1:"+server.port+"/health",{signal:AbortSignal.timeout(3000)});
    assert.equal(normal.status,200);assert.deepEqual(await normal.json(),{runtime:"GS",ok:true});
    assert.equal(response(await expired).status,408);
    const head=response(await exchange(server.port,[request("","","HEAD /health HTTP/1.1")]));
    assert.equal(head.body.length,0);assert.equal(head.headers["content-length"],"26");
    const all=request("Content-Length: 5\r\nExpect: 100-continue\r\n","hello");
    const complete=await exchange(server.port,[all]);assert.ok(!complete.includes("100 Continue"));assert.equal(response(complete).body.toString(),"hello");
    const pipelined=Buffer.concat([request("","","GET /health HTTP/1.1"),request("","","GET /missing HTTP/1.1")]);
    const one=response(await exchange(server.port,[pipelined]));assert.equal(one.body.length,26);
  }finally{idle?.destroy();server.stop();}
}));

test("invalid owned output spans become bounded error responses and body admission precedes continue",{skip:!linux},()=>temporary(async dir=>{
  const opts={transport:"stdio",requestBytes:1024,bodyBytes:4,responseBytes:1024},file=join(dir,"admission.elf");
  const a=compileNativeLinuxHttp(example,"native_http_service",opts);writeFileSync(file,a.image,{mode:0o700});
  const oversized=launch(file,request("Content-Length: 5\r\nExpect: 100-continue\r\n"));
  assert.equal(response(oversized).status,413);assert.ok(!oversized.includes("100 Continue"));
  for(const code of ["out","ints_set(ints_set(ints_set(out,0,1),1,0),2,32)","ints_set(ints_set(ints_set(out,0,1),1,64),2,4294967295)"]){
    const source="fn invalid(out:ints,request:ints,wire:ints)->ints="+code+";";
    writeFileSync(file,compileNativeLinuxHttp(source,"invalid",opts).image,{mode:0o700});
    const r=response(launch(file,request("","","GET / HTTP/1.1")));
    assert.equal(r.status,500);assert.equal(r.body.length,0);
  }
}));

test("GS reply construction checks borrowed body totals and no-content responses",()=>{
  const mime=[116n,101n,120n,116n,47n,112n,108n,97n,105n,110n];
  for(const status of [204,205,304]){
    const out=runNativeProgram(app,"http1_reply_literal",{out:zero(256),status:BigInt(status),mime,body:[65n,66n],head:false});
    const r=response(bytes(out).subarray(64,64+Number(out[2])));assert.equal(r.body.length,0);
    assert.equal(r.headers["content-length"],status===204?undefined:status===205?"0":"2");
  }
  const raw=request("Content-Length: 2\r\n","ab"),metadata=[...parse(raw)];metadata[10]=3n;
  const out=runNativeProgram(app,"http1_reply_request",{out:zero(256),status:200n,mime,request:metadata,wire:words(raw),head:false});
  assert.equal(out[0],0n);assert.equal(out[2],0n);
});

test("canonical CLI builds, verifies and atomically preserves the previous HTTP executable on failure",{skip:!linux},()=>temporary(async dir=>{
  const {fileURLToPath}=await import("node:url"),{statSync,readdirSync}=await import("node:fs");
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url)),file=join(dir,"service.elf"),source=join(dir,"service.gs"),config=join(dir,"options.json");
  writeFileSync(source,example);writeFileSync(config,JSON.stringify({transport:"stdio",requestBytes:8192,bodyBytes:4096,responseBytes:8192}));
  const command=operation=>spawnSync(process.execPath,[cli,operation,source,"native_http_service",file,"--options",config],{encoding:"utf8",timeout:15000});
  const built=command("native-http-linux");assert.equal(built.status,0,built.stderr);
  const original=readFileSync(file),receipt=JSON.parse(built.stdout);assert.equal(statSync(file).mode&0o111,0o111);
  const checked=command("native-http-linux-check");assert.equal(checked.status,0,checked.stderr);assert.deepEqual(JSON.parse(checked.stdout),receipt);
  assert.equal(response(launch(file,request("","","GET /health HTTP/1.1"))).status,200);
  writeFileSync(source,"fn broken(");assert.notEqual(command("native-http-linux").status,0);assert.deepEqual(readFileSync(file),original);
  assert.deepEqual(readdirSync(dir).sort(),["options.json","service.elf","service.gs"]);
  const help=spawnSync(process.execPath,[cli,"--help"],{encoding:"utf8"});assert.match(help.stdout,/native-http-linux-check/);
}));

test("standalone native GS HTTP listener serves unlimited sequential TCP requests and recovers from malformed input",{skip:!linux},()=>temporary(async dir=>{
  const freePort=()=>new Promise((res,rej)=>{const s=net.createServer();s.once("error",rej);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>res(p));});});
  for(const bad of [{transport:"listen",port:0},{transport:"listen",port:70000},{transport:"listen",host:"bad.host"},{transport:"listen",backlog:0},{transport:"listen",reusePort:"yes"}])
    assert.throws(()=>compileNativeLinuxHttp(example,"native_http_service",bad));
  const port=await freePort(),file=join(dir,"listener.elf");
  const opts={transport:"listen",host:"127.0.0.1",port,backlog:128,requestBytes:8192,bodyBytes:4096,responseBytes:8192,drainTimeoutMs:50};
  const built=compileNativeLinuxHttp(example,"native_http_service",opts);
  writeFileSync(file,built.image,{mode:0o755});
  const receipt=verifyNativeLinuxHttp(example,"native_http_service",built.image,opts);
  assert.equal(receipt.runtime.connection,"standalone-tcp-listener");
  assert.equal(receipt.runtime.concurrency,"persistent-accept-loop");
  assert.equal(receipt.runtime.requestsPerProcess,"unlimited");
  const child=spawn(file,[],{env:{PATH:""},stdio:["ignore","pipe","pipe"]});
  try{
    for(let i=0;i<50;i++){try{await new Promise((res,rej)=>{const s=net.connect(port,"127.0.0.1",()=>{s.end();res();});s.once("error",rej);});break;}catch{await delay(20);}}
    const send=raw=>new Promise((res,rej)=>{const chunks=[];const s=net.connect(port,"127.0.0.1",()=>s.write(raw));s.on("data",c=>chunks.push(c));s.on("end",()=>res(Buffer.concat(chunks)));s.on("error",rej);});
    assert.equal(response(await send(request("","","GET /health HTTP/1.1"))).status,200);
    assert.equal(response(await send(request("Content-Length: 5\r\n","hello"))).body.toString(),"hello");
    assert.equal(response(await send(request("Transfer-Encoding: chunked\r\n","5\r\nworld\r\n0\r\n\r\n"))).body.toString(),"world");
    assert.equal(response(await send(Buffer.from("GET / HTTP/1.1\r\n\r\n"))).status,400);
    await new Promise(res=>{const s=net.connect(port,"127.0.0.1",()=>{s.destroy();res();});});
    for(let i=0;i<20;i++)assert.equal(response(await send(request("","","GET /health HTTP/1.1"))).status,200);
  }finally{child.kill("SIGTERM");await once(child,"exit");}
}));

test("SO_REUSEPORT native GS HTTP listeners scale across multiple zero-libc worker processes on one port",{skip:!linux},()=>temporary(async dir=>{
  const freePort=()=>new Promise((res,rej)=>{const s=net.createServer();s.once("error",rej);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>res(p));});});
  const port=await freePort(),file=join(dir,"reuseport.elf");
  const opts={transport:"listen",host:"127.0.0.1",port,backlog:256,reusePort:true,requestBytes:8192,bodyBytes:4096,responseBytes:8192,drainTimeoutMs:50};
  const built=compileNativeLinuxHttp(example,"native_http_service",opts);
  writeFileSync(file,built.image,{mode:0o755});
  const receipt=verifyNativeLinuxHttp(example,"native_http_service",built.image,opts);
  assert.equal(receipt.runtime.concurrency,"multi-worker-reuseport");
  const workers=Array.from({length:4},()=>spawn(file,[],{env:{PATH:""},stdio:["ignore","pipe","pipe"]}));
  try{
    for(let i=0;i<50;i++){try{await new Promise((res,rej)=>{const s=net.connect(port,"127.0.0.1",()=>{s.end();res();});s.once("error",rej);});break;}catch{await delay(20);}}
    await delay(50);
    for(const w of workers)assert.equal(w.exitCode,null,"all SO_REUSEPORT workers must bind the same port cleanly");
    const send=raw=>new Promise((res,rej)=>{const chunks=[];const s=net.connect(port,"127.0.0.1",()=>s.write(raw));s.on("data",c=>chunks.push(c));s.on("end",()=>res(Buffer.concat(chunks)));s.on("error",rej);});
    const replies=await Promise.all(Array.from({length:80},(_,i)=>send(request("Content-Length: 4\r\n",String(1000+i)))));
    replies.forEach((raw,i)=>{const r=response(raw);assert.equal(r.status,200);assert.equal(r.body.toString(),String(1000+i));});
  }finally{
    for(const w of workers)w.kill("SIGTERM");
    await Promise.all(workers.map(w=>w.exitCode===null?once(w,"exit"):Promise.resolve()));
  }
}));

test("HTTP/1.1 keep-alive reuses a single TCP connection across requests and honors Connection: close",{skip:!linux},()=>temporary(async dir=>{
  const freePort=()=>new Promise((res,rej)=>{const s=net.createServer();s.once("error",rej);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>res(p));});});
  assert.throws(()=>compileNativeLinuxHttp(example,"native_http_service",{transport:"listen",keepAlive:"yes"}));
  const port=await freePort(),file=join(dir,"keepalive.elf");
  const opts={transport:"listen",host:"127.0.0.1",port,backlog:128,keepAlive:true,requestBytes:8192,bodyBytes:4096,responseBytes:8192,drainTimeoutMs:50};
  const built=compileNativeLinuxHttp(example,"native_http_service",opts);
  writeFileSync(file,built.image,{mode:0o755});
  const receipt=verifyNativeLinuxHttp(example,"native_http_service",built.image,opts);
  assert.equal(receipt.runtime.keepAlive,true);
  const child=spawn(file,[],{env:{PATH:""},stdio:["ignore","pipe","pipe"]});
  try{
    for(let i=0;i<50;i++){try{await new Promise((res,rej)=>{const s=net.connect(port,"127.0.0.1",()=>{s.end();res();});s.once("error",rej);});break;}catch{await delay(20);}}
    // Reuse ONE single TCP socket for 100 sequential HTTP/1.1 requests
    const sock=net.connect(port,"127.0.0.1");
    await once(sock,"connect");
    let buf=Buffer.alloc(0);
    const nextResponse=()=>new Promise((res,rej)=>{
      const check=()=>{
        const end=buf.indexOf("\r\n\r\n");
        if(end<0)return false;
        const head=buf.subarray(0,end).toString();
        const m=head.match(/Content-Length:\s*(\d+)/i);
        const len=m?Number(m[1]):0;
        if(buf.length<end+4+len)return false;
        const frame=buf.subarray(0,end+4+len);
        buf=buf.subarray(end+4+len);
        sock.off("data",onData);sock.off("error",rej);
        res(response(frame));
        return true;
      };
      const onData=chunk=>{buf=Buffer.concat([buf,chunk]);check();};
      if(!check()){sock.on("data",onData);sock.once("error",rej);}
    });
    for(let i=0;i<100;i++){
      const payload=String(1000+i);
      sock.write(request("Content-Length: 4\r\n",payload));
      const r=await nextResponse();
      assert.equal(r.status,200);
      assert.equal(r.headers.connection,"keep-alive");
      assert.equal(r.body.toString(),payload);
    }
    // Explicit Connection: close closes the socket cleanly
    sock.write(request("Connection: close\r\n","","GET /health HTTP/1.1"));
    const last=await nextResponse();
    assert.equal(last.status,200);
    assert.equal(last.headers.connection,"close");
    await once(sock,"end");
    // New connection still works after keep-alive close
    const send=raw=>new Promise((res,rej)=>{const chunks=[];const s=net.connect(port,"127.0.0.1",()=>s.write(raw));s.on("data",c=>chunks.push(c));s.on("end",()=>res(Buffer.concat(chunks)));s.on("error",rej);});
    assert.equal(response(await send(request("Connection: close\r\n","","GET /health HTTP/1.1"))).status,200);
  }finally{child.kill("SIGTERM");await once(child,"exit");}
}));

test("standalone native GS HTTP listener supports IPv6 loopback (::1) and rejects invalid IPv6 hosts",{skip:!linux},()=>temporary(async dir=>{
  for(const bad of ["::1%eth0","[::1]",":::","1::2::3","1:2:3:4:5:6:7:8::","gggg::","::ffff:999.0.0.1"])
    assert.throws(()=>compileNativeLinuxHttp(example,"native_http_service",{transport:"listen",host:bad}),/Invalid native HTTP host/);
  const freePort6=()=>new Promise((res,rej)=>{const s=net.createServer();s.once("error",rej);s.listen(0,"::1",()=>{const p=s.address().port;s.close(()=>res(p));});});
  let port;
  try{port=await freePort6();}catch{return;}
  const file=join(dir,"listen6.elf");
  const opts={transport:"listen",host:"::1",port,backlog:64,keepAlive:true,requestBytes:8192,bodyBytes:4096,responseBytes:8192,drainTimeoutMs:50};
  const built=compileNativeLinuxHttp(example,"native_http_service",opts);
  writeFileSync(file,built.image,{mode:0o755});
  verifyNativeLinuxHttp(example,"native_http_service",built.image,opts);
  const child=spawn(file,[],{env:{PATH:""},stdio:["ignore","pipe","pipe"]});
  try{
    for(let i=0;i<50;i++){try{await new Promise((res,rej)=>{const s=net.connect({port,host:"::1"},()=>{s.end();res();});s.once("error",rej);});break;}catch{await delay(20);}}
    const send=raw=>new Promise((res,rej)=>{const chunks=[];const s=net.connect({port,host:"::1"},()=>s.write(raw));s.on("data",c=>chunks.push(c));s.on("end",()=>res(Buffer.concat(chunks)));s.on("error",rej);});
    const r=response(await send(request("Content-Length: 7\r\nConnection: close\r\n","ipv6-ok","POST /echo HTTP/1.1")));
    assert.equal(r.status,200);
    assert.equal(r.body.toString(),"ipv6-ok");
    const bad=response(await send(Buffer.from("BAD\r\n\r\n")));
    assert.equal(bad.status,400);
    const after=response(await send(request("Connection: close\r\n","","GET /health HTTP/1.1")));
    assert.equal(after.status,200);
  }finally{child.kill("SIGTERM");await once(child,"exit");}
}));

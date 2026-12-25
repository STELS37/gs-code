import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawn,spawnSync} from "node:child_process";
import {generateKeyPairSync,createPublicKey} from "node:crypto";
import {once} from "node:events";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {buildNativeLinuxElf} from "../src/native-machine-linux-container.mjs";
import {signNativeLinuxDeployment,verifyNativeLinuxDeployment} from "../src/native-deployment.mjs";

const native=process.platform==="linux"&&process.arch==="x64";
const input=values=>{
  const b=Buffer.alloc(values.length*8);
  values.forEach((v,i)=>b.writeBigInt64LE(BigInt(v),i*8));
  return b;
};
const exec=(file,data)=>spawnSync(file,[],{input:data,env:{PATH:""},timeout:3000});
function temporary(run){
  const dir=mkdtempSync(join(tmpdir(),"gs-linux-"));
  try{return run(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
test("standalone ELF preserves exact runtime arguments and contracts on Linux x86-64",{skip:!native},()=>temporary(dir=>{
  const file=join(dir,"program");
  for(let n=0;n<=6;n++){
    const names=Array.from({length:n},(_,i)=>"x"+i);
    const args=names.map(x=>x+":int").join(",");
    const bounds=names.length?" requires "+names.map(x=>x+">=-100 && "+x+"<=100").join(" && "):"";
    const body=names.length?names.map((x,i)=>"("+x+"*"+(i+1)+")").join("+"):"42";
    const program=compileNative("fn f("+args+")->int"+bounds+" = "+body+";");
    const artifact=compileNativeLinuxExecutable(program,"f");
    assert.equal(artifact.manifest.status,"verified");
    assert.equal(!!artifact.manifest.admission,n>0);
    assert.deepEqual(compileNativeLinuxExecutable(program,"f").image,artifact.image);
    assert.deepEqual(verifyNativeLinuxExecutable(program,"f",artifact.image),artifact.manifest);
    writeFileSync(file,artifact.image,{mode:0o700});
    for(const values of [names.map(()=>0),names.map((_,i)=>i-4),names.map((_,i)=>i%2?-100:100)]){
      const result=exec(file,input(values));
      assert.equal(result.status,0,result.error?.message);
      assert.equal(result.stdout.length,8);
      assert.equal(result.stdout.readBigInt64LE(),runNativeProgram(program,"f",Object.fromEntries(names.map((x,i)=>[x,values[i]]))));
    }
    if(n){
      const short=exec(file,Buffer.alloc(n*8-1));
      assert.equal(short.status,2);assert.equal(short.stdout.length,0);
      const bad=exec(file,input([101,...names.slice(1).map(()=>0)]));
      assert.equal(bad.status,3);assert.equal(bad.stdout.length,0);
    }
  }
}));
test("signed ABI boundaries and exact non-box admission survive direct execution",{skip:!native},()=>temporary(dir=>{
  const file=join(dir,"program");
  const p=compileNative("fn f(x:int)->int=x;");
  writeFileSync(file,compileNativeLinuxExecutable(p,"f").image,{mode:0o700});
  for(const v of [-(1n<<63n),-1n,0n,1n,(1n<<63n)-1n]){
    const r=exec(file,input([v]));
    assert.equal(r.status,0);assert.equal(r.stdout.readBigInt64LE(),v);
  }
  const q=compileNative("fn f(x:int,y:int)->int requires x>=-100 && x<=100 requires y>=-100 && y<=100 requires x<y = x-y;");
  writeFileSync(file,compileNativeLinuxExecutable(q,"f").image);
  for(const [x,y] of [[1,2],[-100,100],[100,100],[4,3],[-101,-100]]){
    const r=exec(file,input([x,y]));
    if(x>=-100&&x<=100&&y>=-100&&y<=100&&x<y){
      assert.equal(r.status,0);assert.equal(r.stdout.readBigInt64LE(),BigInt(x-y));
    }else{assert.equal(r.status,3);assert.equal(r.stdout.length,0);}
  }
}));
test("entry retries partial reads without losing bytes",{skip:!native},async()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-linux-partial-"));
  try{
    const p=compileNative("fn f(x:int)->int=x;"),file=join(dir,"program");
    writeFileSync(file,compileNativeLinuxExecutable(p,"f").image,{mode:0o700});
    const child=spawn(file,[],{env:{PATH:""}}),chunks=[],closed=once(child,"close");
    child.stdout.on("data",chunk=>chunks.push(chunk));
    const data=input([-123456789n]);
    child.stdin.write(data.subarray(0,3));
    await new Promise(resolve=>setTimeout(resolve,40));
    assert.equal(child.exitCode,null);
    child.stdin.end(data.subarray(3));
    const [status]=await closed;
    assert.equal(status,0);assert.equal(Buffer.concat(chunks).readBigInt64LE(),-123456789n);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("independent ELF verifier rejects altered headers, branch protocol and kernel semantics",()=>{
  const p=compileNative("fn f(x:int)->int requires x>=0 && x<=100=x+1;");
  const {image,manifest}=compileNativeLinuxExecutable(p,"f");
  const reject=mutate=>{const b=Buffer.from(image);mutate(b);assert.throws(()=>verifyNativeLinuxExecutable(p,"f",b),/GS Linux executable/);};
  reject(b=>b[0]^=1); // ELF magic
  reject(b=>b[24]^=1); // entry point
  reject(b=>b[68]|=2); // writable executable segment
  reject(b=>b[124]|=1); // executable stack
  reject(b=>b[176]^=1); // private frame
  reject(b=>b[176+4+30]^=1); // I/O branch relocation
  reject(b=>b[manifest.admission.offset+manifest.admission.bytes-1]=0x90);
  reject(b=>b[manifest.computation.offset+manifest.computation.bytes-1]=0x90);
  const changed=compileNative("fn f(x:int)->int requires x>=0 && x<=100=x+2;");
  assert.throws(()=>verifyNativeLinuxExecutable(changed,"f",image),/unverified kernel/);
  const alteredDomain=compileNative("fn f(x:int)->int requires x>=0 && x<=101=x+1;");
  assert.throws(()=>verifyNativeLinuxExecutable(alteredDomain,"f",image),/unverified kernel/);
});
test("GS compiler type rules become standalone deterministic native executables via CLI",{skip:!native},()=>temporary(dir=>{
  const source=new URL("../src/selfhost/types.gs",import.meta.url).pathname,
    cli=new URL("../src/cli.mjs",import.meta.url).pathname;
  const a=join(dir,"one"),b=join(dir,"two");
  for(const file of [a,b]){
    const r=spawnSync(process.execPath,[cli,"native-linux",source,"type_arithmetic",file],{env:{PATH:""},timeout:15000});
    assert.equal(r.status,0,r.stderr.toString());
    assert.equal(JSON.parse(r.stdout).runtime.interpreter,false);
  }
  assert.deepEqual(readFileSync(a),readFileSync(b));
  const checked=spawnSync(process.execPath,[cli,"native-linux-check",source,"type_arithmetic",a],{env:{PATH:""},timeout:15000});
  assert.equal(checked.status,0,checked.stderr.toString());
  assert.equal(JSON.parse(checked.stdout).status,"verified");
  for(const x of [0,1,2,3,4])for(const y of [0,1,2,3,4]){
    const r=exec(a,input([x,y]));assert.equal(r.status,0);
    assert.equal(r.stdout.readBigInt64LE(),x===1&&y===1?1n:0n);
  }
}));

test("CLI exports and independently checks a demanded coordinate of an inferred GS result",{skip:!native},()=>temporary(dir=>{
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname,file=join(dir,"result.gs"),image=join(dir,"result");
  const source="fn f(x:int,y:int)=record(a:x<0,b:y*y);";
  writeFileSync(file,source);
  const call=(...args)=>spawnSync(process.execPath,[cli,...args],{timeout:30000,maxBuffer:8*1024*1024});
  const a=call("native-linux",file,"f",image,"--observation","0"),
    b=call("native-linux-check",file,"f",image,"--observation","0");
  assert.equal(a.status,0,a.stderr.toString());assert.equal(b.status,0,b.stderr.toString());
  const manifest=JSON.parse(a.stdout);
  assert.deepEqual(manifest,JSON.parse(b.stdout));
  assert.deepEqual(manifest.output.coordinate,{path:["a"],type:"bool",ordinal:0});
  for(const x of [-1n,0n,1n]){
    const result=exec(image,input([x,1n<<62n]));
    assert.equal(result.status,0);assert.equal(result.stdout.readBigInt64LE(),x<0n?1n:0n);
  }
  const previous=readFileSync(image);
  assert.notEqual(call("native-linux",file,"f",image,"--observation","1").status,0);
  assert.deepEqual(readFileSync(image),previous);
  assert.notEqual(call("native-linux-check",file,"f",image,"--observation","1").status,0);
}));

test("MCP exports an exact inferred result coordinate without changing the program revision",{skip:!native},async()=>{
  const {Client}=await import("../src/zero-dep-mcp-client.mjs");
  const {StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-linux-observation-"));
  const client=new Client({name:"gs-linux-observation-test",version:"1"});
  const source="fn neg(x:int)=x<0; fn f(x:int,y:int)=record(a:neg(x),b:y*y);",file=join(dir,"f.gs");
  writeFileSync(file,source);
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      new URL("../src/mcp-stdio.mjs",import.meta.url).pathname,"--native-graph",file,
      "--evolution-store",join(dir,"research")]}));
    const request={expectedRevision:0,format:"linux-executable",function:"f",reuseResearch:false,observation:0};
    const r=await client.callTool({name:"gs_native_export",arguments:request});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    const result=r.structuredContent,p=compileNative(source,{schema:nativeGraphSchema});
    assert.equal(result.revision,0);
    assert.deepEqual(result.manifest.output.coordinate,{path:["a"],type:"bool",ordinal:0});
    const bytes=Buffer.from(result.image,"base64");
    assert.deepEqual(verifyNativeLinuxExecutable(p,"f",bytes,{observation:0}),result.manifest);
    const image=join(dir,"result");writeFileSync(image,bytes,{mode:0o700});
    const run=exec(image,input([-7n,1n<<62n]));
    assert.equal(run.status,0);assert.equal(run.stdout.readBigInt64LE(),1n);
    const failed=await client.callTool({name:"gs_native_export",arguments:{...request,observation:1}});
    assert.equal(failed.isError,true);
    const again=await client.callTool({name:"gs_native_export",arguments:request});
    assert.notEqual(again.isError,true,JSON.stringify(again));
    assert.equal(again.structuredContent.revision,0);
    assert.equal(again.structuredContent.image,result.image);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

test("accepted and pending revisions export executable bytes through the actual MCP API",async()=>{
  const {Client}=await import("../src/zero-dep-mcp-client.mjs");
  const {StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-linux-mcp-"));
  const client=new Client({name:"gs-linux-executable-test",version:"1"});
  const source="fn f(x:int)->int requires x>=0 && x<=100 ensures result>=0=x+1;";
  const file=join(dir,"source.gs");
  writeFileSync(file,source);
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      new URL("../src/mcp-stdio.mjs",import.meta.url).pathname,"--native-graph",file,
      "--evolution-store",join(dir,"research")]}));
    const call=async(name,args)=>{
      const r=await client.callTool({name,arguments:args});
      assert.notEqual(r.isError,true,JSON.stringify(r));
      return r.structuredContent;
    };
    const request={expectedRevision:0,format:"linux-executable",function:"f",reuseResearch:false};
    const first=await call("gs_native_export",request);
    assert.deepEqual(Buffer.from(first.image,"base64"),compileNativeLinuxExecutable(compileNative(source),"f").image);
    const isolated=await call("gs_native_export",{...request,isolate:true});
    const checked=verifyNativeLinuxExecutable(compileNative(source),"f",Buffer.from(isolated.image,"base64"),{isolate:true});
    assert.equal(checked.imageHash,isolated.manifest.imageHash);
    assert.deepEqual(checked.runtime.isolation,isolated.manifest.runtime.isolation);
    assert.equal(isolated.manifest.runtime.isolation.kind,"linux-seccomp-bpf");
    assert.equal(isolated.semanticHash,first.semanticHash);
    const target={function:"f",section:"body",path:[1]};
    const node=await call("gs_native_inspect",{expectedRevision:0,target});
    const preview=await call("gs_native_preview",{expectedRevision:0,operations:[
      {kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:"2"}}]});
    assert.ok(preview.id);
    const next=await call("gs_native_export",{...request,id:preview.id});
    assert.equal(next.revision,0);assert.equal(next.id,preview.id);
    assert.notEqual(next.manifest.imageHash,first.manifest.imageHash);
    const updated=compileNative(source.replace("x+1","x+2"));
    assert.equal(verifyNativeLinuxExecutable(updated,"f",Buffer.from(next.image,"base64")).status,"verified");
    const unchanged=await call("gs_native_export",request);
    assert.equal(unchanged.manifest.imageHash,first.manifest.imageHash);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

test("GS-owned syscall boundary is verified independently and preserves scalar execution",{skip:!native},()=>temporary(dir=>{
  const file=join(dir,"isolated"),p=compileNative("fn f(x:int)->int requires x>=0 && x<100 = x+3;");
  const ordinary=compileNativeLinuxExecutable(p,"f"),isolated=compileNativeLinuxExecutable(p,"f",{isolate:true});
  const {image,manifest}=isolated,boundary=manifest.runtime.isolation;
  assert.equal(manifest.semanticHash,ordinary.manifest.semanticHash);
  assert.deepEqual(boundary.allowed.map(r=>r.name),["read","write","exit"]);
  assert.equal(boundary.noNewPrivileges,true);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",image),manifest);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",image,{isolate:true}),manifest);
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",ordinary.image,{isolate:true}),/required Linux effect boundary/);
  for(const offset of [176,190,205,boundary.filterOffset,boundary.filterOffset+7,
    boundary.bodyOffset-1,boundary.bodyOffset,manifest.computation.offset]){
    const changed=Buffer.from(image);changed[offset]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(p,"f",changed,{isolate:true}),/GS Linux/);
  }
  writeFileSync(file,image,{mode:0o700});
  const r=exec(file,input([7]));assert.equal(r.status,0,String(r.error??r.signal));assert.equal(r.stdout.readBigInt64LE(),10n);
  assert.equal(exec(file,input([100])).status,3);
  assert.equal(exec(file,Buffer.alloc(7)).status,2);
  const constant=compileNative("fn f()->int=42;"),c=compileNativeLinuxExecutable(constant,"f",{isolate:true});
  assert.deepEqual(c.manifest.runtime.isolation.allowed.map(r=>r.name),["write","exit"]);
  writeFileSync(file,c.image);assert.equal(exec(file,Buffer.alloc(0)).stdout.readBigInt64LE(),42n);
}));

test("kernel rejects effects outside the generated filter even in independent executable fixtures",{skip:!native},()=>temporary(dir=>{
  const file=join(dir,"fixture"),end=Buffer.from("bf00000000b83c0000000f050f0b","hex");
  // These test-only bodies perform harmless syscalls, without a GS proof.
  // They test kernel enforcement independently of compiler validation.
  const fixtures=[
    "b8270000000f05",                       // getpid
    "b800000000bf0100000031f631d20f05",     // read(1,NULL,0)
    "b801000000bf0200000031f631d20f05",     // write(2,NULL,0)
    "b80000004031ff31f631d20f05"           // x32 syscall number
  ];
  for(const hex of fixtures){
    const body=Buffer.concat([Buffer.from(hex,"hex"),end]);
    writeFileSync(file,buildNativeLinuxElf(body,{isolate:true}),{mode:0o700});
    const result=exec(file,Buffer.alloc(0));
    assert.equal(result.signal,"SIGSYS",JSON.stringify({hex,status:result.status,error:result.error?.message}));
    assert.equal(result.stdout.length,0);
  }
  // A read-free entry must not be able to read even its stdin.
  writeFileSync(file,buildNativeLinuxElf(Buffer.concat([Buffer.from("31c031ff31f631d20f05","hex"),end]),{isolate:true,read:false}));
  assert.equal(exec(file,Buffer.alloc(0)).signal,"SIGSYS");
}));

test("authenticated deployment binds verified machine bytes, semantic identity, publisher and release context",()=>{
  const p=compileNative("fn f(x:int)->int requires x>=0 && x<100 = x+3;"),a=compileNativeLinuxExecutable(p,"f",{isolate:true});
  const {privateKey,publicKey}=generateKeyPairSync("ed25519"),other=generateKeyPairSync("ed25519");
  const release={channel:"fixture/stable",revision:7},verification={isolate:true};
  const {envelope,manifest}=signNativeLinuxDeployment(p,"f",a.image,{release,privateKeys:[privateKey],verification});
  assert.equal(manifest.imageHash,a.manifest.imageHash);
  const trust={channel:release.channel,minimumRevision:7,trustedPublicKeys:[publicKey],verification};
  const checked=verifyNativeLinuxDeployment(p,"f",a.image,envelope,trust);
  assert.deepEqual(checked.release,release);assert.equal(checked.signers[0].algorithm,"ed25519");
  assert.deepEqual(checked.manifest,a.manifest);
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",a.image,envelope,{...trust,minimumRevision:8}),/revision mismatch/);
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",a.image,envelope,{...trust,channel:"fixture/testing"}),/context/);
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",a.image,envelope,{...trust,trustedPublicKeys:[other.publicKey]}),/publisher signature/);
  const altered=structuredClone(envelope),payload=JSON.parse(Buffer.from(altered.payload,"base64"));
  payload.release.revision=8;altered.payload=Buffer.from(JSON.stringify(payload)).toString("base64");
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",a.image,altered,trust),/publisher signature/);
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",a.image,{...envelope,payloadType:"application/json"},trust),/envelope/);
  const forged=structuredClone(envelope);forged.signatures[0].sig=Buffer.alloc(64).toString("base64");
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",a.image,forged,trust),/publisher signature/);
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",a.image,{...envelope,signatures:[...envelope.signatures,...envelope.signatures]},trust),/duplicate/);
  const ordinary=compileNativeLinuxExecutable(p,"f").image;
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",ordinary,envelope,{...trust,verification:{}}),/differs from verified artifact/);
  const damaged=Buffer.from(a.image);damaged[a.manifest.computation.offset]^=1;
  assert.throws(()=>signNativeLinuxDeployment(p,"f",damaged,{release,privateKeys:[privateKey],verification}),/GS Linux/);
  assert.throws(()=>signNativeLinuxDeployment(p,"f",a.image,{release,privateKeys:[privateKey,privateKey],verification}),/distinct/);
});

const mlDsaProvider=spawnSync("openssl",["list","-signature-algorithms"],{encoding:"utf8"});
test("hybrid DSSE release verifies Ed25519 and standardized ML-DSA-65 without copying private key files",{skip:!native||mlDsaProvider.status!==0||!mlDsaProvider.stdout.includes("ML-DSA-65")},()=>temporary(dir=>{
  const keyFile=join(dir,"ml-dsa.pem"),key=spawnSync("openssl",["genpkey","-algorithm","ML-DSA-65"],{maxBuffer:1024*1024});
  assert.equal(key.status,0,key.stderr?.toString());
  writeFileSync(keyFile,key.stdout,{mode:0o600});key.stdout.fill(0);
  const exported=spawnSync("openssl",["pkey","-in",keyFile,"-pubout","-outform","DER"]);
  assert.equal(exported.status,0,exported.stderr?.toString());
  const pq=createPublicKey({key:exported.stdout,format:"der",type:"spki"}),{privateKey,publicKey}=generateKeyPairSync("ed25519");
  const p=compileNative("fn f()->int=42;"),artifact=compileNativeLinuxExecutable(p,"f",{isolate:true}),release={channel:"hybrid/fixture",revision:1},verification={isolate:true};
  const {envelope}=signNativeLinuxDeployment(p,"f",artifact.image,{release,privateKeys:[privateKey,{mlDsa65KeyFile:keyFile}],verification});
  const trust={channel:release.channel,trustedPublicKeys:[publicKey,pq],verification};
  const checked=verifyNativeLinuxDeployment(p,"f",artifact.image,envelope,trust);
  assert.deepEqual(checked.signers.map(k=>k.algorithm),["ed25519","ml-dsa-65"]);
  assert.deepEqual(envelope.signatures.map(s=>Buffer.from(s.sig,"base64").length),[64,3309]);
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",artifact.image,{...envelope,signatures:[envelope.signatures[0]]},trust),/publisher signature/);
  const corrupt=structuredClone(envelope),sig=Buffer.from(corrupt.signatures[1].sig,"base64");sig[0]^=1;corrupt.signatures[1].sig=sig.toString("base64");
  assert.throws(()=>verifyNativeLinuxDeployment(p,"f",artifact.image,corrupt,trust),/publisher signature/);
}));

test("owner CLI signs and verifies a real isolated GS release with explicit trusted keys",()=>temporary(dir=>{
  const file=join(dir,"program.gs"),image=join(dir,"program"),envelope=join(dir,"envelope.json"),
    signing=join(dir,"signing.json"),trust=join(dir,"trust.json"),keyFile=join(dir,"private.pem"),publicFile=join(dir,"public.pem");
  const {privateKey,publicKey}=generateKeyPairSync("ed25519");
  writeFileSync(keyFile,privateKey.export({format:"pem",type:"pkcs8"}),{mode:0o600});
  writeFileSync(publicFile,publicKey.export({format:"pem",type:"spki"}));
  writeFileSync(file,"fn f()->int=42;");
  const release={channel:"cli/fixture",revision:9},verification={isolate:true};
  writeFileSync(signing,JSON.stringify({release,keys:[{algorithm:"ed25519",file:"private.pem"}],verification}));
  const config={channel:release.channel,minimumRevision:9,keys:["public.pem"],verification};
  writeFileSync(trust,JSON.stringify(config));
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname,call=(command,...args)=>spawnSync(process.execPath,[cli,command,file,"f",image,...args],{timeout:30000});
  const built=call("native-linux","--isolate");assert.equal(built.status,0,built.stderr.toString());
  const verified=call("native-linux-check","--isolate");assert.equal(verified.status,0,verified.stderr.toString());
  const signed=call("native-linux-sign",signing,envelope);assert.equal(signed.status,0,signed.stderr.toString());
  const checked=call("native-linux-signature-check",envelope,trust);assert.equal(checked.status,0,checked.stderr.toString());
  assert.deepEqual(JSON.parse(checked.stdout).release,release);
  assert.equal(JSON.parse(checked.stdout).manifest.imageHash,JSON.parse(built.stdout).imageHash);
  writeFileSync(trust,JSON.stringify({...config,minimumRevision:10}));
  assert.notEqual(call("native-linux-signature-check",envelope,trust).status,0);
}));

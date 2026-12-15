import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawn,spawnSync} from "node:child_process";
import {once} from "node:events";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";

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

test("accepted and pending revisions export executable bytes through the actual MCP API",async()=>{
  const {Client}=await import("@modelcontextprotocol/client");
  const {StdioClientTransport}=await import("../scripts/stdio-fixture.mjs");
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

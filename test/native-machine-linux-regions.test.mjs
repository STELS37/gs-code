import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {lexNative,decodeNativeLexicalTrace} from "../src/native-lexer.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const widths={u8:1,u16:2,s32:4,u32:4};
function payload(kind,value){
  if(typeof value==="string"){
    assert.equal(kind,"u16");return Buffer.from(value,"utf16le");
  }
  const bytes=Buffer.alloc(value.length*widths[kind]);
  value.forEach((v,i)=>{
    const offset=i*widths[kind];
    if(kind==="s32")bytes.writeInt32LE(Number(v),offset);
    else bytes.writeUIntLE(Number(v),offset,widths[kind]);
  });
  return bytes;
}
function input(kind,regions,scalars=[]){
  const header=Buffer.alloc(8*(regions.length+scalars.length));
  regions.forEach((a,i)=>header.writeBigUInt64LE(BigInt(a.length),8*i));
  scalars.forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*(regions.length+i)));
  return Buffer.concat([header,...regions.map(v=>payload(kind,v))]);
}
function output(kind,bytes){
  return Array.from({length:bytes.length/widths[kind]},(_,i)=>BigInt(kind==="s32"?
    bytes.readInt32LE(i*4):bytes.readUIntLE(i*widths[kind],widths[kind])));
}
function temporary(run){
  const dir=mkdtempSync(join(tmpdir(),"gs-linux-regions-"));
  try{return run(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
function executable(dir,p,name,regionOptions){
  const {image,manifest}=compileNativeLinuxExecutable(p,name,{regionOptions});
  const file=join(dir,"program");writeFileSync(file,image,{mode:0o700});
  const run=bytes=>spawnSync(file,[],{input:bytes,env:{PATH:""},timeout:10000,maxBuffer:32*1024*1024});
  return {run,image,manifest};
}
function scalar(r){
  assert.equal(r.status,0,r.error?.message??String(r.signal));
  assert.equal(r.stdout.length,8);
  return r.stdout.readBigInt64LE();
}
function rejection(r,status){
  assert.equal(r.status,status,r.error?.message??String(r.signal));assert.equal(r.stdout.length,0);
}
test("dynamic record regions preserve signed and unsigned physical values and empty views",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(a:ints,i:int)->int=ints_get(a,i,-17);");
  for(const [kind,values] of [["u8",[0,128,255]],["u16",[0,32768,65535]],
    ["u32",[0,2147483648,4294967295]],["s32",[-2147483648,-1,2147483647]]]){
    const options={kind},a=executable(dir,p,"f",options);
    assert.equal(a.manifest.status,"reproduced");
    assert.equal(a.manifest.entry.verification,"independent-protocol-decoder");
    assert.equal(a.manifest.kernel.verification,"canonical-record-lowering-replay");
    assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,{regionOptions:options}),a.manifest);
    for(const i of [-1,0,1,2,3,9007199254740991])
      assert.equal(scalar(a.run(input(kind,[values],[i]))),i>=0&&i<values.length?BigInt(values[i]):-17n);
    assert.equal(scalar(a.run(input(kind,[[]],[0]))),-17n);
  }
}));
test("native owned updates preserve captures, immutable old-state semantics and checked ranges",{skip:!linux},()=>temporary(dir=>{
  const source="fn step(a:ints,i:int,b:ints)->ints=ints_set(a,i,ints_get(b,i,0)); "+
    "fn f(a:ints,b:ints)->ints=iterate(step,ints_len(a),a,b); "+
    "fn put(a:ints,i:int,v:int)->ints=ints_set(a,i,v); "+
    "fn pair(a:ints)->ints=ints_set(ints_set(a,0,ints_get(a,1,0)),1,ints_get(a,0,0));";
  const p=compileNative(source);
  const a=executable(dir,p,"f",{kind:"u16"});
  for(const [x,y] of [[[],[]],[[1,2,3],[]],[[1,2],[65535,32768]],[[5,6,7],[1]]]){
    const r=a.run(input("u16",[x,y]));
    assert.equal(r.status,0);
    assert.deepEqual(output("u16",r.stdout),runNativeProgram(p,"f",{a:x,b:y}));
  }
  const put=executable(dir,p,"put",{kind:"u16",entryDomains:{i:[-10,10],v:[-100,100000]}});
  const ok=put.run(input("u16",[[7,8,9]],[1,65535]));
  assert.equal(ok.status,0);assert.deepEqual(output("u16",ok.stdout),[7n,65535n,9n]);
  rejection(put.run(input("u16",[[7,8]],[1,65536])),3);
  rejection(put.run(input("u16",[[7,8]],[1,-1])),3);
  const outside=put.run(input("u16",[[7,8]],[-1,65536]));
  assert.equal(outside.status,0);assert.deepEqual(output("u16",outside.stdout),[7n,8n]);
  rejection(put.run(input("u16",[[7,8]],[11,1])),3);
  const pair=executable(dir,p,"pair",{kind:"s32"});
  const swap=pair.run(input("s32",[[9,3]]));assert.equal(swap.status,0);
  assert.deepEqual(output("s32",swap.stdout),[3n,9n]);
}));
test("dynamic entry guards reject bad counts, incomplete streams, bools and original GS preconditions",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(a:ints,i:int,b:bool)->int requires i>=0 && i<ints_len(a) = b ? ints_get(a,i,0) : -1;");
  const a=executable(dir,p,"f",{kind:"s32",entryDomains:{i:[-100,100]}});
  assert.equal(scalar(a.run(input("s32",[[12,34]],[1,true]))),34n);
  assert.equal(scalar(a.run(input("s32",[[12,34]],[1,false]))),-1n);
  for(const [i,b] of [[-1,1],[2,1],[0,2],[0,-1],[101,1]])
    rejection(a.run(input("s32",[[12,34]],[i,b])),3);
  rejection(a.run(Buffer.alloc(23)),2);
  rejection(a.run(input("s32",[[12,34]],[0,1]).subarray(0,31)),2);
  const bad=Buffer.alloc(24);bad.writeBigUInt64LE(1n<<32n);
  rejection(a.run(bad),3);
  bad.writeBigUInt64LE(1n<<30n);rejection(a.run(bad),3);
}));
test("UTF-16 view preserves code units including lone surrogates; two input regions use one semantic graph",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(s:text,i:int)->int=text_at(s,i); fn n(s:text)->int=text_len(s); "+
    "fn g(a:text,b:text,i:int)->int=text_at(a,i)+text_at(b,i);");
  const s="A\0\ud800\ud83d\ude00\uffff\udc00";
  const a=executable(dir,p,"f");
  for(let i=-1;i<=s.length;i++)
    assert.equal(scalar(a.run(input("u16",[s],[i]))),runNativeProgram(p,"f",{s,i}));
  const n=executable(dir,p,"n");
  assert.equal(scalar(n.run(input("u16",[s]))),BigInt(s.length));
  assert.equal(scalar(n.run(input("u16",[""]))),0n);
  const g=executable(dir,p,"g");
  for(const i of [-1,0,2,8])assert.equal(scalar(g.run(input("u16",[s,"xyz"],[i]))),runNativeProgram(p,"g",{a:s,b:"xyz",i}));
  assert.throws(()=>compileNativeLinuxExecutable(p,"f",{regionOptions:{kind:"s32"}}),/UTF-16/);
}));
test("16-bit record storage works through the existing portable WASM backend too",()=>{
  const p=compileNative("fn f(a:ints,i:int,v:int)->ints=ints_set(a,i,v); fn at(a:ints,i:int)->int=ints_get(a,i,-1);");
  const r=compileNativeRecordBuffer(p,{fields:[{base:0,stride:2,offset:0,kind:"u16"}],
    entries:["f","at"],entryDomains:{f:{i:[-10,10],v:[0,65535]},at:{i:[-10,10]}}});
  const memory=new WebAssembly.Memory({initial:1});
  const instance=new WebAssembly.Instance(new WebAssembly.Module(r.bytes),{env:{memory}}).exports;
  const data=new Uint16Array(memory.buffer,0,3);data.set([1,32768,65535]);
  assert.equal(instance.at(3,2n),65535n);assert.equal(instance.at(3,-1n),-1n);
  instance.f(3,1n,54321n);assert.deepEqual([...data],[1,54321,65535]);
});
test("independent entry decoding and canonical record replay reject modified images",()=>{
  const p=compileNative("fn f(a:ints,b:ints,i:int)->int=ints_get(a,i,-1)+ints_get(b,i,-1);");
  const options={kind:"s32",registerAllocation:false},a=compileNativeLinuxExecutable(p,"f",{regionOptions:options});
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,{regionOptions:options}),a.manifest);
  assert.deepEqual(compileNativeLinuxExecutable(p,"f",{regionOptions:options}).image,a.image);
  for(const offset of [0,68,176,180,176+20,a.manifest.kernel.offset,a.image.length-1]){
    const changed=Buffer.from(a.image);changed[offset]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(p,"f",changed,{regionOptions:options}),/GS Linux/);
  }
  const changed=compileNative("fn f(a:ints,b:ints,i:int)->int=ints_get(a,i,-1)-ints_get(b,i,-1);");
  assert.throws(()=>verifyNativeLinuxExecutable(changed,"f",a.image,{regionOptions:options}),/GS Linux/);
});
test("real compiler adjacency queries execute standalone on relocatable multi-region memory",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative(readFileSync(new URL("../src/selfhost/graph.gs",import.meta.url),"utf8"));
  const a=executable(dir,p,"graph_child",{kind:"s32"});
  const offsets=[0,3,3,5],edges=[12,13,14,21,22];
  for(let node=-1;node<=4;node++)for(let index=-1;index<=4;index++)
    assert.equal(scalar(a.run(input("s32",[offsets,edges],[node,index]))),runNativeProgram(p,"graph_child",{offsets,edges,node,index}));
}));
test("fixed-length recurrence proof separates payload calls from shape and preserves call safety",async()=>{
  const v=await createNativeVerifier({solver:"native"});
  try{
    const good=await v.check("fn value(x:int)->int ensures result==x+1; fn step(a:ints,i:int)->ints ensures ints_len(result)==ints_len(a)=ints_set(a,i,value(i)); fn f(a:ints)->ints ensures ints_len(result)==ints_len(a)=iterate(step,ints_len(a),a);");
    assert.equal(good.status,"proven");
    const bad=await v.check("fn value(x:int)->int requires x<2 ensures result==x+1; fn step(a:ints,i:int)->ints ensures ints_len(result)==ints_len(a)=ints_set(a,i,value(i)); fn f(a:ints)->ints ensures ints_len(result)==ints_len(a)=iterate(step,ints_len(a),a);");
    assert.notEqual(bad.functions.find(x=>x.name==="f").status,"proven");
    const wrong=await v.check("fn value(x:int)->int ensures result==x+1; fn step(a:ints,i:int)->ints ensures ints_len(result)==ints_len(a)=ints_set(a,i,value(i)); fn f(a:ints)->ints ensures ints_len(result)==ints_len(a)+1=iterate(step,ints_len(a),a);");
    assert.notEqual(wrong.functions.find(x=>x.name==="f").status,"proven");
  }finally{await v.close();}
});
const lexicalSource=readFileSync(new URL("../src/selfhost/lexical.gs",import.meta.url),"utf8");
function observed(run){try{return {tokens:run()}}catch(error){return {error:error.message}}}
test("GS-owned native lexical trace matches the canonical lexer on source files and adversarial text",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative(lexicalSource),a=executable(dir,p,"lexical_trace");
  const sources=[""," ","fn f(x:int)->int=x+1;","// comment\nfn x()->int=1;",
    "a.b _x.z9 a.3","a..b","a.","/","&","|| && -> => <= != >= ==",
    '"hello" "escaped\\\"quote" "\\uD800"','"\\x"','"unfinished','"escape\\',
    'x "a" y','"\n"','\u00a0\u2028\ufeff x','x\ud800','//\ud800\nfn'];
  const root=new URL("../src/selfhost/",import.meta.url);
  for(const name of readdirSync(root).filter(n=>n.endsWith(".gs")))
    sources.push(readFileSync(new URL(name,root),"utf8"));
  let seed=0xc0ffee;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  const alphabet='aZ_123 .\n\t//""\\!=>&|(){};:\u00a0\ud800';
  for(let i=0;i<128;i++)sources.push(Array.from({length:random(64)},()=>alphabet[random(alphabet.length)]).join(""));
  for(const s of sources){
    const r=a.run(input("u16",[Array(s.length+1).fill(65535),s]));
    assert.equal(r.status,0,r.error?.message??String(r.signal));
    assert.equal(r.stdout.length,2*(s.length+1));
    const marks=output("u16",r.stdout);
    assert.deepEqual(observed(()=>decodeNativeLexicalTrace(s,marks)),observed(()=>lexNative(s)),JSON.stringify(s.slice(0,100)));
  }
  const s="fn f()->int=1;",full=output("u16",a.run(input("u16",[Array(s.length+1).fill(0),s])).stdout);
  const short=output("u16",a.run(input("u16",[Array(3).fill(0),s])).stdout);
  assert.deepEqual(short,full.slice(0,3));
  const longer=output("u16",a.run(input("u16",[Array(s.length+3).fill(222),s])).stdout);
  assert.deepEqual(longer,[...full,222n,222n]);
}));
test("unified CLI reproduces collection executables and publishes explicit representation metadata",{skip:!linux},()=>temporary(dir=>{
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname,source=join(dir,"source.gs"),
    target=join(dir,"program"),options=join(dir,"options.json");
  writeFileSync(source,"fn f(s:ints,i:int)->int=ints_get(s,i,-1);");
  writeFileSync(options,JSON.stringify({kind:"u8",entryDomains:{i:[-10,10]}}));
  const call=command=>spawnSync(process.execPath,[cli,command,source,"f",target,"--region-options",options],{timeout:15000});
  const built=call("native-linux");assert.equal(built.status,0,built.stderr.toString());
  const checked=call("native-linux-check");assert.equal(checked.status,0,checked.stderr.toString());
  assert.deepEqual(JSON.parse(checked.stdout),JSON.parse(built.stdout));
  assert.equal(scalar(spawnSync(target,[],{input:input("u8",[[42,99]],[1]),env:{PATH:""}})),99n);
}));
test("MCP executable export carries text and collection regions without new tool or source projection",async()=>{
  const {Client}=await import("@modelcontextprotocol/client");
  const {StdioClientTransport}=await import("../scripts/stdio-fixture.mjs");
  const dir=mkdtempSync(join(tmpdir(),"gs-linux-region-mcp-")),client=new Client({name:"gs-region-test",version:"1"});
  const source="fn f(a:ints,i:int)->int=ints_get(a,i,-1);",file=join(dir,"source.gs");
  writeFileSync(file,source);
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      new URL("../src/mcp-stdio.mjs",import.meta.url).pathname,"--native-graph",file,"--evolution-store",join(dir,"research")]}));
    const regionOptions={kind:"u8",entryDomains:{i:[-10,10]}};
    const res=await client.callTool({name:"gs_native_export",arguments:{expectedRevision:0,format:"linux-executable",
      function:"f",regionOptions,reuseResearch:false}});
    assert.notEqual(res.isError,true,JSON.stringify(res));
    const artifact=res.structuredContent;
    assert.equal(artifact.manifest.status,"reproduced");
    assert.equal(verifyNativeLinuxExecutable(compileNative(source),"f",Buffer.from(artifact.image,"base64"),{regionOptions}).imageHash,artifact.manifest.imageHash);
  }finally{await client.close();rmSync(dir,{recursive:true,force:true});}
});

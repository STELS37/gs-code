import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,writeFileSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash,createCipheriv,createHmac,hkdfSync} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {openNativeResidentExecution,openNativeResidentAes256Gcm,openNativeResidentSha256,benchmarkNativeResidentRecord,replayNativeResidentRecordTiming} from "../src/native-deployment.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {wordClockMoment,wordAffineMatrixPower,wordBinomialMoment,wordPolynomialDimension,
  composeWordPolynomialFunctions,powerWordPolynomialFunction,evaluateWordPolynomialFunction,
  applyWordPolynomialFunction,wordPolynomialSemanticHash} from "../src/native-record-vector-machine.mjs";
import {kernelHex as wordPolynomialHex,initialWords as wordPolynomialWords} from "../scripts/legacy-archive/generated/native-word-polynomial.mjs";
import {lexNative,decodeNativeLexicalTrace} from "../src/native-parser-graph.mjs";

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
function executable(dir,p,name,regionOptions,compileOptions={}){
  const {image,manifest}=compileNativeLinuxExecutable(p,name,{regionOptions,...compileOptions});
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
test("selfhosted text equality uses independently verified regions and preserves compound-view fallback",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(a:text,b:text)->int=a==b?1:0;"),
    a=executable(dir,p,"f",undefined,{selfhost:true,isolate:true});
  assert.equal(a.manifest.status,"verified");
  assert.equal(a.manifest.computation.evidence.evidence.machineEqualities,1);
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",a.image,{isolate:true}));
  // Preferred selfhost selection now admits this direct GS source kernel.
  // Explicit source-only verification checks the same counted observation.
  // Compound views below retain their existing record fallback.
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,{selfhost:true,isolate:true}),a.manifest);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,{regionOptions:{backend:"source"},isolate:true}),a.manifest);
  const altered=Buffer.from(a.image);altered[0]^=1;
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",altered,{selfhost:true,isolate:true}));
  const values=["","a","b","aa","note","contact","location","audio","text",
    "\u0000","\ud800","\udfff","\uffff","😀","a\u0000","a\ud800","中".repeat(4097)];
  for(const x of values)for(const y of values){
    const r=scalar(a.run(input("u16",[x,y])));
    assert.equal(r,BigInt(x===y?1:0),JSON.stringify([x,y]));
    assert.equal(r,runNativeProgram(p,"f",{a:x,b:y}),JSON.stringify([x,y]));
  }
  const unequal=compileNative("fn f(a:text,b:text)->int=a!=b?1:0;"),
    b=executable(dir,unequal,"f",undefined,{selfhost:true});
  for(const [x,y] of [["","a"],["a","a"],["a","ab"],["\ud800","\udfff"]])
    assert.equal(scalar(b.run(input("u16",[x,y]))),BigInt(x!==y?1:0));
  const concat=compileNative('fn f(a:text,b:text)->int=text_concat(a,"!") == text_concat(b,"!") ? 1:0;'),
    c=executable(dir,concat,"f",undefined,{selfhost:true,isolate:true});
  for(const [x,y] of [["",""],["a","a"],["a","b"],["a","aa"],["\ud800","\ud800"],["😀","😀"]])
    assert.equal(scalar(c.run(input("u16",[x,y]))),BigInt(x===y?1:0));
  const slice=compileNative("fn f(a:text,b:text,i:int)->int=text_slice(a,i,text_len(a))==b?1:0;"),
    d=executable(dir,slice,"f",undefined,{selfhost:true});
  for(const [x,y] of [["",""],["abc","bc"],["abc","abc"],["abc","c"],["\ud800x","x"]])
    for(const i of [-2n,-1n,0n,1n,2n,3n,4n])
      assert.equal(scalar(d.run(input("u16",[x,y],[i]))),
        runNativeProgram(slice,"f",{a:x,b:y,i}),JSON.stringify([x,y,String(i)]));
  assert.equal(compileNativeLinuxExecutable(p,"f",{selfhost:true,regionOptions:{backend:"source"}}).manifest.status,"verified");
}));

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
  const {Client}=await import("../src/zero-dep-mcp-client.mjs");
  const {StdioClientTransport}=await import("../scripts/dev-js-tests/stdio-fixture.mjs");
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

test("isolated region entry admits exactly anonymous RW arena allocation and preserves the native ABI",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(a:ints,i:int)->int=ints_get(a,i,-17);"),regionOptions={kind:"s32"};
  const a=compileNativeLinuxExecutable(p,"f",{regionOptions,isolate:true}),file=join(dir,"isolated");
  assert.deepEqual(a.manifest.runtime.isolation.allowed.map(r=>r.name),["read","write","mmap","exit"]);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,{regionOptions,isolate:true}),a.manifest);
  writeFileSync(file,a.image,{mode:0o700});
  const run=data=>spawnSync(file,[],{input:data,env:{PATH:""},timeout:10000});
  assert.equal(scalar(run(input("s32",[[3,7,9]],[1]))),7n);
  assert.equal(scalar(run(input("s32",[[]],[0]))),-17n);
  rejection(run(Buffer.alloc(7)),2);
  const b=compileNativeLinuxExecutable(p,"f",{regionOptions});
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",b.image,{regionOptions,isolate:true}),/required Linux effect boundary/);
  const changed=Buffer.from(a.image);changed[a.manifest.runtime.isolation.bodyOffset-4]^=1;
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",changed,{regionOptions,isolate:true}),/effect filter/);
}));


function cryptoSource(name){return readFileSync(new URL("../src/selfhost/"+name+".gs",import.meta.url),"utf8");}
function cryptoExecutable(dir,program,name,extent,mode,isolate=true){
  const options={regionOptions:{kind:"u32",recordExtent:extent,cryptoAcceleration:mode},isolate},
    result=compileNativeLinuxExecutable(program,name,options),file=join(dir,name+"-"+mode+(isolate?"-isolated":""));
  writeFileSync(file,result.image,{mode:0o700});
  const run=(words)=>spawnSync(file,[],{input:input("u32",[words]),env:{PATH:""},timeout:10000,maxBuffer:32*1024*1024});
  assert.deepEqual(verifyNativeLinuxExecutable(program,name,result.image,options),result.manifest);
  return {...result,options,file,run};
}
test("hardware crypto projections preserve all owned words and ordinary code for changed closures",{skip:!linux},()=>temporary(dir=>{
  const cases=[["sha256","sha256_chain",96,16,"sha256"],["aes-gcm","aes256_ctr_expanded",104,4,"aes256-ctr"]];
  for(const [source,name,header,block,algorithm] of cases){
    const p=compileNative(cryptoSource(source));
    for(const n of [1,3,17]){
      const extent=header+n*block,words=Array.from({length:extent},(_,i)=>(Math.imul(i,2654435761)+n*71291)>>>0);
      if(source==="aes-gcm")words[91]=0xffffffff;
      const a=cryptoExecutable(dir,p,name,extent,"auto"),b=cryptoExecutable(dir,p,name,extent,"scalar");
      assert.equal(a.manifest.kernel.hardware.algorithm,algorithm);
      assert.equal(a.manifest.kernel.hardware.blocks,n);assert.equal(a.manifest.kernel.hardware.recordExtent,extent);
      assert.equal(b.manifest.kernel.hardware,undefined);
      const ar=a.run(words),br=b.run(words);
      assert.equal(ar.status,0,String(ar.signal??ar.error));assert.equal(br.status,0,String(br.signal??br.error));
      assert.deepEqual(ar.stdout,br.stdout);
      assert.deepEqual(output("u32",ar.stdout),Array.from(runNativeProgram(p,name,{s:words})));
      const corrupt=Buffer.from(a.image);corrupt[a.manifest.kernel.offset+3]^=1;
      assert.throws(()=>verifyNativeLinuxExecutable(p,name,corrupt,a.options),/record body differs/);
      assert.throws(()=>verifyNativeLinuxExecutable(p,name,a.image,b.options),/kernel entry relocation|record body differs/);
      rejection(a.run(words.slice(1)),3);
    }
    const incomplete=cryptoExecutable(dir,p,name,header+block+1,"auto");
    assert.equal(incomplete.manifest.kernel.hardware,undefined);
  }
  const source=cryptoSource("sha256"),changed=compileNative(source.replace("ints_set(s,8+i,0)","ints_set(s,8+i,1)"));
  const normal=cryptoExecutable(dir,changed,"sha256_chain",112,"auto");
  assert.equal(normal.manifest.kernel.hardware,undefined);
  const words=Array(112).fill(17),result=normal.run(words);
  assert.equal(result.status,0);assert.deepEqual(output("u32",result.stdout),Array.from(runNativeProgram(changed,"sha256_chain",{s:words})));
}));

test("hardware SHA-NI chaining and AES-NI expanded CTR agree with independent standard byte implementations",{skip:!linux},()=>temporary(dir=>{
  const sha=compileNative(cryptoSource("sha256")),aes=compileNative(cryptoSource("aes-gcm"));
  for(const n of [0,1,55,56,64,65,1024]){
    const message=Buffer.from(Array.from({length:n},(_,i)=>(i*193+37)&255)),padded=Buffer.alloc(Math.ceil((n+9)/64)*64);
    message.copy(padded);padded[n]=128;padded.writeBigUInt64BE(8n*BigInt(n),padded.length-8);
    const words=Array.from(runNativeProgram(sha,"sha256_workspace",{}),Number);
    for(let i=0;i<padded.length;i+=4)words.push(padded.readUInt32LE(i));
    const a=cryptoExecutable(dir,sha,"sha256_chain",words.length,"auto"),r=a.run(words);
    assert.equal(r.status,0);const digest=Buffer.alloc(32);
    for(let i=0;i<8;i++)digest.writeUInt32BE(r.stdout.readUInt32LE(4*i),4*i);
    assert.deepEqual(digest,createHash("sha256").update(message).digest());
  }
  const key=Buffer.from(Array.from({length:32},(_,i)=>i)),iv=Buffer.from("00112233445566778899aabb00000001","hex");
  for(const n of [1,3,64]){
    const data=Buffer.from(Array.from({length:16*n},(_,i)=>(i*29+67)&255)),initial=Array(104).fill(0);
    for(let i=0;i<8;i++)initial[i]=key.readUInt32BE(4*i);
    for(let i=0;i<4;i++)initial[88+i]=iv.readUInt32BE(4*i);
    const words=Array.from(runNativeProgram(aes,"aes256_expand",{s:initial}),Number);
    for(let i=0;i<data.length;i+=4)words.push(data.readUInt32BE(i));
    const a=cryptoExecutable(dir,aes,"aes256_ctr_expanded",words.length,"auto"),r=a.run(words);
    assert.equal(r.status,0);const ciphertext=Buffer.alloc(data.length),next=Buffer.from(iv);
    next.writeUInt32BE(iv.readUInt32BE(12)+1,12);
    for(let i=0;i<data.length;i+=4)ciphertext.writeUInt32BE(r.stdout.readUInt32LE(4*104+i),i);
    const cipher=createCipheriv("aes-256-ctr",key,next);
    assert.deepEqual(ciphertext,Buffer.concat([cipher.update(data),cipher.final()]));
    assert.equal(r.stdout.readUInt32LE(91*4),iv.readUInt32BE(12)+n);
  }
}));
const qemuAvailable=linux&&spawnSync("qemu-x86_64",["--version"],{encoding:"utf8"}).status===0;
test("the same ELF falls back on an emulated CPU without SHA-NI or AES-NI",{skip:!qemuAvailable},()=>temporary(dir=>{
  for(const [src,name,extent] of [["sha256","sha256_chain",144],["aes-gcm","aes256_ctr_expanded",116]]){
    const p=compileNative(cryptoSource(src)),a=cryptoExecutable(dir,p,name,extent,"auto",false),
      words=Array.from({length:extent},(_,i)=>(Math.imul(i,23456789)+123)>>>0),local=a.run(words),
      fallback=spawnSync("qemu-x86_64",["-cpu","qemu64",a.file],{input:input("u32",[words]),timeout:10000});
    assert.ok(a.manifest.kernel.hardware);assert.equal(local.status,0);
    assert.equal(fallback.status,0,fallback.stderr?.toString());assert.deepEqual(fallback.stdout,local.stdout);
  }
}));
test("GS hardware instruction templates reproduce exactly and establish all declared geometry contracts",async()=>{
  const {selfhostModules,readSelfhostSource}=await import("../src/selfhost/modules.mjs"),
    {emitNativeModule}=await import("../src/native-codegen.mjs"),
    t=selfhostModules.find(t=>t.source==="selfhost/x86-crypto.gs"),p=compileNative(readSelfhostSource(t));
  assert.equal(emitNativeModule(p),readFileSync(new URL("../src/"+t.output,import.meta.url),"utf8"));
  const v=await createNativeVerifier({solver:"native"});
  try{
    const result=await v.checkProgram(p),declared=p.functions.filter(f=>f.ensures.length);
    // The module grows as new machine projections are added. Check
    // every actual contract, including the original and resident GCM
    // templates, instead of pinning an unrelated total function count.
    for(const name of ["crypto_region_guard","crypto_sha_loop","crypto_aes_loop","crypto_gcm_expand",
      "crypto_gcm_multiply","crypto_gcm_mode_guard","crypto_gcm_mode"])
      assert.ok(declared.some(f=>f.name===name),name+" geometry contract");
    for(const f of declared)assert.equal(result.functions.find(r=>r.name===f.name).status,"proven",f.name);
  }finally{await v.close();}
});


// Full GCM uses the ordinary four-scalar ABI. One native image handles
// all admitted public record shapes, rather than one binary per length.
const gcmDomains={ab:[0,4096],db:[0,4096],an:[0,65536],dn:[0,65536]};
function fullGcmExecutable(dir,program,name,mode,isolate=true,entryDomains=gcmDomains){
  const options={regionOptions:{kind:"u32",entryDomains,cryptoAcceleration:mode},isolate},
    result=compileNativeLinuxExecutable(program,name,options),file=join(dir,name+"-"+mode+(isolate?"-isolated":""));
  assert.deepEqual(verifyNativeLinuxExecutable(program,name,result.image,options),result.manifest);
  writeFileSync(file,result.image,{mode:0o700});
  const run=(words,args)=>spawnSync(file,[],{input:input("u32",[words],args),env:{PATH:""},timeout:20000,maxBuffer:32*1024*1024});
  return {...result,options,file,run};
}
function gcmPack(words,offset,data){
  for(let i=0;i<data.length;i++){
    const j=offset+(i>>>2),shift=24-8*(i&3);
    words[j]=((words[j]&~(255<<shift))|(data[i]<<shift))>>>0;
  }
}
function gcmUnpack(words,offset,size){
  const out=Buffer.alloc(size);
  for(let i=0;i<size;i++)out[i]=words[offset+(i>>>2)]>>>(24-8*(i&3));
  return out;
}
function gcmFixture(an,dn,extra=0,salt=1){
  const make=(n,s)=>Buffer.from(Array.from({length:n},(_,i)=>(Math.imul(i+1,193+s)+salt*47+s)&255));
  const key=make(32,1),nonce=make(12,5),aad=make(an,7),data=make(dn,11),ab=Math.ceil(an/16),db=Math.ceil(dn/16),base=104+4*ab;
  // Arbitrary initial scratch, padding and unused suffix must agree with
  // the canonical whole-region semantics, not merely the visible tag.
  const words=Array.from({length:base+4*db+extra},(_,i)=>(Math.imul(i+salt,2654435761)+127)>>>0);
  gcmPack(words,0,key);gcmPack(words,88,nonce);gcmPack(words,104,aad);gcmPack(words,base,data);
  const cipher=createCipheriv("aes-256-gcm",key,nonce);cipher.setAAD(aad);
  const ciphertext=Buffer.concat([cipher.update(data),cipher.final()]),tag=cipher.getAuthTag();
  return {words,base,args:[ab,db,an,dn],key,nonce,aad,data,ciphertext,tag};
}
function gcmResult(run,words,args){
  const r=run(words,args);assert.equal(r.status,0,String(r.error??r.signal));
  assert.equal(r.stdout.length,4*words.length);
  return Array.from({length:words.length},(_,i)=>r.stdout.readUInt32LE(4*i));
}
test("full hardware AES-GCM agrees on every tail, all published words and rejects tampering before decryption",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative(cryptoSource("aes-gcm")),seal="aes256_gcm_seal",open="aes256_gcm_open",
    fast=Object.fromEntries([seal,open].map(n=>[n,fullGcmExecutable(dir,p,n,"auto")])),
    scalar=Object.fromEntries([seal,open].map(n=>[n,fullGcmExecutable(dir,p,n,"scalar")]));
  for(const n of [seal,open]){
    assert.equal(fast[n].manifest.kernel.hardware.algorithm,"aes256-gcm");
    assert.equal(fast[n].manifest.kernel.hardware.operation,n===seal?"seal":"open");
    assert.equal(scalar[n].manifest.kernel.hardware,undefined);
    const bad=Buffer.from(fast[n].image);bad[fast[n].manifest.kernel.offset+7]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(p,n,bad,fast[n].options),/record body differs/);
  }
  const cases=[[0,0],[0,16],[16,0],[32,64],[65536,65536],[65535,65521]];
  for(let n=1;n<16;n++)cases.push([n,32+n],[32+n,n],[0,n],[n,0]);
  let salt=0;
  for(const [an,dn] of cases){
    const f=gcmFixture(an,dn,salt%3,++salt),{words,args,base,data,ciphertext,tag}=f;
    const sealed=gcmResult(fast[seal].run,words,args),baseline=gcmResult(scalar[seal].run,words,args);
    assert.deepEqual(sealed,baseline);
    assert.equal(sealed[100],1);assert.ok(sealed.slice(0,96).every(x=>x===0));
    assert.deepEqual(gcmUnpack(sealed,base,dn),ciphertext);assert.deepEqual(gcmUnpack(sealed,96,16),tag);
    if(an+dn<100){
      const [ab,db]=args;
      assert.deepEqual(sealed,Array.from(runNativeProgram(p,seal,{s:words,ab,db,an,dn}),Number));
    }
    const encrypted=words.slice();gcmPack(encrypted,base,ciphertext);gcmPack(encrypted,96,tag);
    const opened=gcmResult(fast[open].run,encrypted,args);
    assert.deepEqual(opened,gcmResult(scalar[open].run,encrypted,args));
    assert.equal(opened[100],1);assert.deepEqual(gcmUnpack(opened,base,dn),data);
    assert.ok(opened.slice(0,96).every(x=>x===0));
    // Each mutation is verified independently; ciphertext must survive
    // a failed authentication unchanged apart from canonical padding.
    for(const at of [96,99,...(an?[104]:[]),...(dn?[base]:[])]){
      const bad=encrypted.slice();bad[at]=(bad[at]^0x80000000)>>>0;
      const rejected=gcmResult(fast[open].run,bad,args);
      assert.deepEqual(rejected,gcmResult(scalar[open].run,bad,args));
      assert.equal(rejected[100],0);assert.ok(rejected.slice(0,96).every(x=>x===0));
      assert.deepEqual(gcmUnpack(rejected,base,dn),gcmUnpack(bad,base,dn));
    }
  }
}));
test("full hardware GCM retains scalar admission and exact canonical fallback on invalid or changed geometry",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative(cryptoSource("aes-gcm")),name="aes256_gcm_seal",f=gcmFixture(5,19,3);
  const broad={ab:[-1,4097],db:[-1,4097],an:[-1,65537],dn:[-1,65537]},
    a=fullGcmExecutable(dir,p,name,"auto",true,broad),b=fullGcmExecutable(dir,p,name,"scalar",true,broad);
  for(const [words,args] of [[f.words,[0,2,5,19]],[f.words,[1,2,-1,19]],[f.words.slice(0,100),f.args],
      [f.words,[1,2,5,65537]],[f.words,[1,2,5,0]],[f.words,[1,2,5,19]]]){
    assert.deepEqual(gcmResult(a.run,words,args),gcmResult(b.run,words,args));
  }
  for(const args of [[4098,0,0,0],[0,0,65538,0],[-2,0,0,0]]){
    const x=a.run(f.words,args),y=b.run(f.words,args);
    assert.equal(x.status,y.status);assert.equal(x.status,3);assert.equal(x.stdout.length,0);
  }
  const changed=compileNative(cryptoSource("aes-gcm").replace("ints_set(s,100,0):\n    let h","ints_set(s,100,2):\n    let h"));
  const c=fullGcmExecutable(dir,changed,name,"auto");
  assert.equal(c.manifest.kernel.hardware,undefined);
}));
test("full hardware GCM falls back through the same ELF on a CPU without AES-NI/PCLMUL",{skip:!qemuAvailable},()=>temporary(dir=>{
  const p=compileNative(cryptoSource("aes-gcm")),f=gcmFixture(17,31,2),
    name="aes256_gcm_seal",a=fullGcmExecutable(dir,p,name,"auto",false);
  assert.ok(a.manifest.kernel.hardware);
  const r=spawnSync("qemu-x86_64",["-cpu","qemu64",a.file],{input:input("u32",[f.words],f.args),timeout:10000});
  assert.equal(r.status,0,r.stderr?.toString());assert.deepEqual(r.stdout,a.run(f.words,f.args).stdout);
  const b=fullGcmExecutable(dir,p,"aes256_gcm_open","auto",false),encrypted=f.words.slice();
  gcmPack(encrypted,f.base,f.ciphertext);gcmPack(encrypted,96,f.tag);
  for(let bad=0;bad<2;bad++){
    if(bad)encrypted[96]=(encrypted[96]^1)>>>0;
    const x=spawnSync("qemu-x86_64",["-cpu","qemu64",b.file],{input:input("u32",[encrypted],f.args),timeout:10000});
    assert.equal(x.status,0,x.stderr?.toString());assert.deepEqual(x.stdout,b.run(encrypted,f.args).stdout);
  }
}));


function decodeResidentFrames(bytes){
  const frames=[];let at=0;
  while(at<bytes.length){
    assert.ok(bytes.length-at>=16);
    const status=Number(bytes.readBigUInt64LE(at)),n=Number(bytes.readBigUInt64LE(at+8));at+=16;
    assert.ok(n<=bytes.length-at);
    frames.push({status,stdout:bytes.subarray(at,at+n)});at+=n;
  }
  return frames;
}
test("resident native record protocol handles variable regions, framed rejection and exact EOF",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(a:ints,x:int)->ints requires x>=0 = ints_set(a,0,x);"),
    regionOptions={kind:"u32",entryDomains:{x:[-5,100]},resident:{capacityBytes:64}},
    options={regionOptions,isolate:true},a=compileNativeLinuxExecutable(p,"f",options),file=join(dir,"resident");
  assert.deepEqual(verifyNativeLinuxExecutable(p,"f",a.image,options),a.manifest);
  assert.deepEqual(a.manifest.input.resident,{capacityBytes:64,request:"repeated-original-record",cleanEOF:"between-headers"});
  assert.equal(a.manifest.responseFrame.cleanup,"zero-used-region-and-frame");
  writeFileSync(file,a.image,{mode:0o700});
  const run=bytes=>spawnSync(file,[],{input:bytes,env:{},timeout:10000}),
    frames=[input("u32",[[1,2]],[9]),input("u32",[[3,4]],[-1]),input("u32",[[5,6,7]],[10]),
      input("u32",[[]],[0]),input("u32",[[8]],[101]),input("u32",[[1]],[2])];
  const r=run(Buffer.concat(frames));assert.equal(r.status,0);
  assert.deepEqual(decodeResidentFrames(r.stdout).map(f=>[f.status,output("u32",f.stdout)]),[[0,[9n,2n]],[3,[]],[0,[10n,6n,7n]],[0,[]],[3,[]],[0,[2n]]]);
  assert.equal(run(Buffer.alloc(0)).status,0);
  for(const partial of [frames[0].subarray(0,1),frames[0].subarray(0,15),frames[0].subarray(0,-1)]){
    const bad=run(Buffer.concat([frames[0],partial]));assert.equal(bad.status,2);
    assert.equal(decodeResidentFrames(bad.stdout).length,1);
  }
  const over=run(input("u32",[Array(17).fill(1)],[0]));assert.equal(over.status,3);assert.equal(over.stdout.length,0);
  const damaged=Buffer.from(a.image);damaged[a.manifest.runtime.isolation.bodyOffset+8]^=1;
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",damaged,options),/entry/);
  assert.throws(()=>verifyNativeLinuxExecutable(p,"f",a.image,{regionOptions:{...regionOptions,resident:{capacityBytes:65}},isolate:true}),/entry/);
}));
test("resident zero-owned region and compact output never retain a previous request",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(a:ints,b:ints,v:int)->ints=ints_set(a,0,ints_get(b,0,v));"),
    regionOptions={kind:"u32",zeroOwned:true,entryDomains:{v:[0,255]},resident:{capacityBytes:64}},
    a=compileNativeLinuxExecutable(p,"f",{regionOptions,isolate:true}),file=join(dir,"zero");
  writeFileSync(file,a.image,{mode:0o700});
  function frame(count,tail,v){
    const h=Buffer.alloc(24);h.writeBigUInt64LE(BigInt(count));h.writeBigUInt64LE(BigInt(tail.length),8);h.writeBigInt64LE(BigInt(v),16);
    return Buffer.concat([h,payload("u32",tail)]);
  }
  const r=spawnSync(file,[],{input:Buffer.concat([frame(4,[99,88],1),frame(1,[77],2),frame(4,[],3)]),timeout:10000});
  assert.equal(r.status,0);assert.deepEqual(decodeResidentFrames(r.stdout).map(f=>output("u32",f.stdout)),[[99n,0n,0n,0n],[77n],[3n,0n,0n,0n]]);
  const q=compileNative("fn f(a:ints)->ints=a;"),sliceOptions={kind:"s32",resident:{capacityBytes:128},outputSlice:{statusWord:0,successValue:1,startWord:1,lengthWord:2}},
    b=compileNativeLinuxExecutable(q,"f",{regionOptions:sliceOptions,isolate:true}),sliceFile=join(dir,"slice");
  writeFileSync(sliceFile,b.image,{mode:0o700});
  const s=spawnSync(sliceFile,[],{input:Buffer.concat([
    input("s32",[[1,3,3,65,66,67]]),input("s32",[[1,3,2,65,256]]),input("s32",[[1,3,1,68]]),input("s32",[[0,0,0]])]),timeout:10000});
  assert.equal(s.status,0);assert.deepEqual(decodeResidentFrames(s.stdout).map(f=>[f.status,f.stdout.toString()]),[[0,"ABC"],[3,""],[0,"D"],[3,""]]);
}));
test("resident host transport serializes snapshots, preserves scalar response and rejects malformed input locally",{skip:!linux},async()=>{
  const p=compileNative("fn f(a:ints,i:int,b:bool)->int requires i>=0 && i<ints_len(a) = b?ints_get(a,i,0):-1;"),
    regionOptions={kind:"s32",entryDomains:{i:[-10,10]},resident:{capacityBytes:64}},
    {image}=compileNativeLinuxExecutable(p,"f",{regionOptions,isolate:true}),
    session=openNativeResidentExecution(p,"f",image,{verification:{regionOptions},timeout:5000});
  try{
    const frame=input("s32",[[4,5]],[1,1]),one=session.run(frame);frame.fill(0);
    const r=await Promise.all([one,session.run(input("s32",[[8]],[1,1])),session.run(input("s32",[[9]],[0,0]))]);
    assert.deepEqual(r.map(v=>[v.status,v.stdout.length?v.stdout.readBigInt64LE():null]),[[0,5n],[3,null],[0,-1n]]);
    for(const malformed of [Buffer.alloc(1),input("s32",[[1]],[0,2]),input("s32",[Array(17).fill(0)],[0,1])])
      await assert.rejects(session.run(malformed),/resident/);
    assert.equal((await session.run(input("s32",[[7]],[0,1]))).stdout.readBigInt64LE(),7n);
    assert.equal((await session.close()).status,0);await assert.rejects(session.run(frame),/closing/);
    const bad=Buffer.from(image);bad[bad.length-1]^=1;
    assert.throws(()=>openNativeResidentExecution(p,"f",bad,{verification:{regionOptions}}),/record body differs/);
  }finally{await session.abort();}
});
test("one verified resident AES-GCM image serves both authenticated operations with independent byte oracles",{skip:!linux},async()=>{
  const worker=await openNativeResidentAes256Gcm({timeout:10000});
  try{
    assert.equal(worker.manifest.kernel.hardware.operation,"record");
    assert.equal(worker.manifest.runtime.isolation.kind,"linux-seccomp-bpf");
    const pid=worker.pid,cases=[[0,0],[17,31],[1,65536],[65536,1],[65536,65536],[3,7]];
    const fixtures=cases.map(([an,dn],i)=>gcmFixture(an,dn,0,i+1));
    const sealed=await Promise.all(fixtures.map(f=>worker.seal(f.key,f.nonce,f.aad,f.data)));
    for(let i=0;i<fixtures.length;i++){
      const f=fixtures[i],s=sealed[i];assert.deepEqual(s.ciphertext,f.ciphertext);assert.deepEqual(s.tag,f.tag);
      const bad=Buffer.from(s.tag);bad[0]^=1;
      await assert.rejects(worker.open(f.key,f.nonce,f.aad,s.ciphertext,bad),/authentication failed/);
      assert.deepEqual(await worker.open(f.key,f.nonce,f.aad,s.ciphertext,s.tag),f.data);
      assert.equal(worker.pid,pid);
    }
    await assert.rejects(worker.seal(Buffer.alloc(31),Buffer.alloc(12),Buffer.alloc(0),Buffer.alloc(0)),/invalid key/);
    assert.deepEqual(await worker.open(fixtures[0].key,fixtures[0].nonce,fixtures[0].aad,sealed[0].ciphertext,sealed[0].tag),Buffer.alloc(0));
    assert.equal((await worker.close()).status,0);
  }finally{await worker.abort();}
});


test("source-closure internal SHA projection shares native subroutines and preserves scalar fallback",{skip:!linux},()=>temporary(dir=>{
  const source=cryptoSource("sha256"),p=compileNative(source+"\nfn twice(s:ints,start:int,n:int)->ints=sha256_chain_range(sha256_chain_range(s,start,n),start,n);"),
    name="twice",domains={start:[-9007199254740991,9007199254740991],n:[-9007199254740991,9007199254740991]},
    options={kind:"u32",entryDomains:domains},auto=executable(dir,p,name,options);
  const fastFile=join(dir,"fast");writeFileSync(fastFile,auto.image,{mode:0o700});
  const slow=executable(dir,p,name,{...options,cryptoAcceleration:"scalar"}),hardware=auto.manifest.kernel.machine.internalProjections;
  assert.ok(hardware?.length);assert.equal(slow.manifest.kernel.machine.internalProjections,undefined);
  const changed=compileNative(source.replace("start<96 || start>ints_len(s)","start<97 || start>ints_len(s)"));
  const changedImage=compileNativeLinuxExecutable(changed,"sha256_chain_range",{regionOptions:{kind:"u32",entryDomains:{start:[0,160],blocks:[0,4]}}});
  assert.equal(changedImage.manifest.kernel.machine.internalProjections,undefined);
  for(const [start,n] of [[96,1],[112,2],[100,3],[96,0],[-1,1],[96,-1],[160,1],[4294967392,1],[96,4294967297]]){
    const words=Array.from({length:160},(_,i)=>Math.imul(i+17,2654435761)>>>0),frame=input("u32",[words],[start,n]),
      a=spawnSync(fastFile,[],{input:frame,timeout:10000}),b=slow.run(frame);
    assert.equal(a.status,0);assert.equal(b.status,0);assert.deepEqual(a.stdout,b.stdout);
    assert.deepEqual(output("u32",a.stdout),Array.from(runNativeProgram(p,name,{s:words,start,n})));
  }
  if(qemuAvailable){
    const frame=input("u32",[Array.from({length:160},(_,i)=>Math.imul(i+7,2654435761)>>>0)],[112,2]),
      q=spawnSync("qemu-x86_64",["-cpu","qemu64",fastFile],{input:frame,timeout:10000});
    assert.equal(q.status,0,q.stderr?.toString());assert.deepEqual(q.stdout,slow.run(frame).stdout);
  }
  assert.deepEqual(verifyNativeLinuxExecutable(p,name,auto.image,{regionOptions:options}),auto.manifest);
  assert.throws(()=>verifyNativeLinuxExecutable(p,name,auto.image,{regionOptions:{...options,cryptoAcceleration:"scalar"}}),/record body differs|kernel entry relocation/);
}));
test("checked packed byte span returns an unaligned region view without compaction and rejects invalid spans",{skip:!linux},async()=>{
  const p=compileNative("fn f(s:ints)->ints=s;"),projection={statusWord:0,startWord:1,lengthWord:2,successValue:1},
    regionOptions={kind:"u32",resident:{capacityBytes:64},outputSpan:projection},
    {image,manifest}=compileNativeLinuxExecutable(p,"f",{regionOptions,isolate:true}),
    w=openNativeResidentExecution(p,"f",image,{verification:{regionOptions},timeout:5000});
  try{
    assert.equal(manifest.output.length,"checked-first-region-byte-span");
    const good=input("u32",[[1,13,5,0x44332211,0x88776655]]);
    const r=await w.run(good);assert.equal(r.status,0);assert.deepEqual(r.stdout,Buffer.from([0x22,0x33,0x44,0x55,0x66]));
    for(const words of [[0,12,4,7],[1,16,1,7],[1,0xffffffff,0,7],[1,12,0xffffffff,7],[1,12]])
      assert.equal((await w.run(input("u32",[words]))).status,3);
    assert.deepEqual((await w.run(input("u32",[[1,12,0]]))).stdout,Buffer.alloc(0));
    assert.deepEqual((await w.run(good)).stdout,r.stdout);
    await w.close();
  }finally{await w.abort();}
  temporary(dir=>{
    const a=executable(dir,p,"f",{kind:"u32",outputSpan:projection}),r=a.run(input("u32",[[1,13,5,0x44332211,0x88776655]]));
    assert.equal(r.status,0);assert.deepEqual(r.stdout,Buffer.from([0x22,0x33,0x44,0x55,0x66]));
  });
});
function independentHkdf(ikm,salt,info,length){
  const prk=createHmac("sha256",salt).update(ikm).digest(),out=Buffer.alloc(length);
  let previous=Buffer.alloc(0);
  try{
    for(let at=0,i=1;at<length;i++){
      const next=createHmac("sha256",prk).update(previous).update(info).update(Buffer.from([i])).digest();
      previous.fill(0);previous=next;at+=next.copy(out,at,0,Math.min(32,length-at));
    }
    return out;
  }finally{prk.fill(0);previous.fill(0);}
}
test("resident GS SHA HMAC HKDF composes internal hardware once and returns only requested bytes",{skip:!linux},async()=>{
  const w=await openNativeResidentSha256({capacityBytes:262144,timeout:10000});
  try{
    const shared=w.manifest.kernel.machine.internalProjections;
    assert.equal(shared.length,1);assert.ok(shared[0].uses>1);assert.equal(w.manifest.kernel.machine.internalProjectionBytes,shared[0].bytes);
    assert.equal(w.manifest.output.length,"checked-first-region-byte-span");
    const make=(n,s)=>Buffer.from(Array.from({length:n},(_,i)=>(Math.imul(i+1,193+s)+s*47)&255));
    for(const n of [0,1,31,55,56,63,64,65,127,128,129,1024,65536]){
      const data=make(n,1),key=make(n>129?81:n,3),info=make(n%101,5);
      assert.deepEqual(await w.sha256(data),createHash("sha256").update(data).digest());
      assert.deepEqual(await w.hmac(key,data),createHmac("sha256",key).update(data).digest());
      for(const length of [0,1,31,32,33,67]){
        const expected=independentHkdf(data,key,info,length);
        if(n&&length)assert.deepEqual(expected,Buffer.from(hkdfSync("sha256",data,key,info,length)));
        assert.deepEqual(await w.hkdf(data,{salt:key,info,length}),expected);
      }
    }
    const ikm=Buffer.alloc(22,0x0b),salt=Buffer.from("000102030405060708090a0b0c","hex"),info=Buffer.from("f0f1f2f3f4f5f6f7f8f9","hex");
    assert.deepEqual(await w.hkdf(ikm,{salt,info,length:42}),Buffer.from("3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865","hex"));
    assert.deepEqual(await w.hkdf(ikm,{salt,info,length:8160}),independentHkdf(ikm,salt,info,8160));
    const longInfo=make(4097,13);assert.deepEqual(await w.hkdf(ikm,{salt,info:longInfo,length:129}),independentHkdf(ikm,salt,longInfo,129));
    const data=make(129,19),expected=createHash("sha256").update(data).digest(),pending=w.sha256(data);data.fill(0);
    assert.deepEqual(await pending,expected);
    await assert.rejects(w.hkdf(ikm,{length:8161}),/extent/);
    await assert.rejects(w.sha256(Buffer.alloc(262144)),/capacity/);
    assert.deepEqual(await w.sha256(ikm),createHash("sha256").update(ikm).digest());
    assert.equal((await w.close()).status,0);
  }finally{await w.abort();}
  const scalar=await openNativeResidentSha256({capacityBytes:16384,cryptoAcceleration:"scalar",timeout:10000});
  try{
    const data=Buffer.from("composed scalar fallback");
    assert.equal(scalar.manifest.kernel.machine.internalProjections,undefined);
    assert.deepEqual(await scalar.sha256(data),createHash("sha256").update(data).digest());
    assert.deepEqual(await scalar.hmac(data,data),createHmac("sha256",data).update(data).digest());
    assert.deepEqual(await scalar.hkdf(data,{salt:data,info:data,length:65}),independentHkdf(data,data,data,65));
    await scalar.close();
  }finally{await scalar.abort();}
});


test("admitted flat region accesses retain exact logical index, representation and relocation semantics",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative("fn f(a:ints,b:ints,i:int,j:int,v:int)->ints=ints_set(ints_set(a,i,ints_get(b,j,17)),j,v);");
  for(const [kind,values,max] of [["u8",[0,7,255],255],["u16",[0,32768,65535],65535],["u32",[0,2147483648,4294967295],4294967295],["s32",[-2147483648,0,2147483647],2147483647]]){
    const base={kind,entryDomains:{i:[-9007199254740991,9007199254740991],j:[-9007199254740991,9007199254740991],v:[-9007199254740991,9007199254740991]}},
      checked=compileNativeLinuxExecutable(p,"f",{regionOptions:base,isolate:true}),
      opt={...base,memoryChecks:"admitted"},admitted=compileNativeLinuxExecutable(p,"f",{regionOptions:opt,isolate:true}),
      a=join(dir,"checked"),b=join(dir,"admitted");
    writeFileSync(a,checked.image,{mode:0o700});writeFileSync(b,admitted.image,{mode:0o700});
    assert.ok(checked.manifest.kernel.machine.checkedAccesses>0);
    assert.equal(admitted.manifest.kernel.machine.checkedAccesses,0);
    assert.equal(admitted.manifest.kernel.machine.admittedAccesses,checked.manifest.kernel.machine.checkedAccesses);
    assert.deepEqual(verifyNativeLinuxExecutable(p,"f",admitted.image,{regionOptions:opt,isolate:true}),admitted.manifest);
    for(const [left,right] of [[values,values.slice().reverse()],[[],values],[values,[]],[[values[0]],[values[1],values[2]]]])
      for(const [i,j,v] of [[0,1,max],[-1,0,max+1],[0,-1,max+1],[9007199254740991,1,0],[-9007199254740991,2,0],[1,0,-1],[1,1,max]]){
        const bytes=input(kind,[left,right],[i,j,v]),r=spawnSync(a,[],{input:bytes,timeout:10000}),s=spawnSync(b,[],{input:bytes,timeout:10000});
        assert.equal(s.status,r.status);assert.deepEqual(s.stdout,r.stdout);
      }
  }
  const q=compileNative("fn f(s:ints)->ints=ints_set(s,2,u32_add(ints_get(s,1,0),1));"),
    opts={kind:"u32",minimumRecords:3,memoryChecks:"admitted"},a=executable(dir,q,"f",opts);
  rejection(a.run(input("u32",[[1,2]])),3);
  assert.deepEqual(output("u32",a.run(input("u32",[[1,2,3,4]])).stdout),[1n,2n,3n,4n]);
  assert.equal(a.manifest.options.minimumRecords,3);
  assert.throws(()=>verifyNativeLinuxExecutable(q,"f",a.image,{regionOptions:{...opts,memoryChecks:"checked"}}),/record body differs|kernel entry relocation/);
}));

test("general word-map vectorization preserves exact widths, alias order, stationary reads and nested capabilities",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative(
    "fn word(a:int,b:int,c:int)->int=u32_add(u32_mul_hi(a,b),u32_rotl(u32_xor(a,b),c)); "+
    "fn step(s:ints,i:int,d:int,a:int,b:int,t:int)->ints="+
    "ints_set(ints_set(s,d+i,word(ints_get(s,a+i,19),ints_get(s,b+i,37),i-40)),b+i,"+
    "u32_add(u32_mul(ints_get(s,d+i,0),ints_get(s,t,41)),u32_rotr(ints_get(s,b+i,0),i+67))); "+
    "fn f(s:ints,n:int,d:int,a:int,b:int,t:int)->ints=iterate(step,n,s,d,a,b,t); "+
    "fn repeated(s:ints,n:int,d:int,a:int,b:int,t:int)->ints=f(f(s,n,d,a,b,t),n,d,a,b,t); "+
    "fn exact_step(s:ints,i:int)->ints=ints_set(s,i,ints_get(s,i,0)+1); "+
    "fn exact(s:ints)->ints=iterate(exact_step,32,s);");
  const domains={n:[-100,128],d:[-9007199254740991,9007199254740991],a:[-100,4294967296],b:[-100,4294967296],t:[-100,4294967296]},
    name="repeated",base={kind:"u32",entryDomains:domains},variants=["scalar","avx2","auto"].map(vectorization=>{
      const opts={...base,vectorization,memoryChecks:"admitted"},a=compileNativeLinuxExecutable(p,name,{regionOptions:opts,isolate:true}),file=join(dir,vectorization);
      writeFileSync(file,a.image,{mode:0o700});
      assert.deepEqual(verifyNativeLinuxExecutable(p,name,a.image,{regionOptions:opts,isolate:true}),a.manifest);
      return {file,...a,opts};
    });
  assert.equal(variants[0].manifest.kernel.machine.internalProjections,undefined);
  for(const [i,lanes] of [[1,[8]],[2,[8,16]]]){
    const m=variants[i].manifest.kernel.machine,projection=m.internalProjections.find(x=>x.function==="f");
    assert.deepEqual(projection.lanes,lanes);assert.equal(projection.writeSpans,2);assert.equal(projection.broadcastReads,1);
    assert.equal(m.vectorContext,"entry-probe-r15");assert.equal(m.checkedAccesses,0);
  }
  const rejected=compileNativeLinuxExecutable(p,"exact",{regionOptions:{kind:"u32",vectorization:"auto"}});
  assert.equal(rejected.manifest.kernel.machine.internalProjections,undefined);
  for(const [count,n,d,a,b,t] of [[128,32,0,32,64,120],[128,24,0,32,64,120],[128,16,0,0,64,127],
    [128,32,0,1,64,120],[128,32,1,0,64,120],[128,32,0,32,1,120],[128,32,0,32,64,7],
    [128,31,0,32,64,120],[128,32,-1,32,64,120],[128,32,4294967296,32,64,120],
    [128,32,-9007199254740991,32,64,120],[128,32,0,32,64,-1],[128,32,0,32,64,128],
    [128,-1,0,32,64,120],[128,0,0,32,64,120],[0,32,0,32,64,0]]){
    const s=Array.from({length:count},(_,i)=>i%7===0?0xffffffff:Math.imul(i+17,2654435761)>>>0),
      frame=input("u32",[s],[n,d,a,b,t]),expected=runNativeProgram(p,name,{s,n,d,a,b,t});
    for(const v of variants){
      const r=spawnSync(v.file,[],{input:frame,timeout:10000});
      assert.equal(r.status,0,JSON.stringify({mode:v.opts.vectorization,count,n,d,a,b,t,signal:r.signal,error:r.error?.message}));assert.deepEqual(output("u32",r.stdout),expected);
    }
  }
  const frame=input("u32",[Array.from({length:128},(_,i)=>Math.imul(i+7,2654435761)>>>0)],[32,0,32,64,120]),
    expected=spawnSync(variants[0].file,[],{input:frame,timeout:10000}).stdout;
  if(qemuAvailable){
    // Linux user-mode emulation does not implement the guest seccomp
    // setup. Exercise the identical kernel in the ordinary ELF entry;
    // the isolated images above are executed and verified on real Linux.
    const emulated=compileNativeLinuxExecutable(p,name,{regionOptions:variants[2].opts}),
      file=join(dir,"emulated");
    writeFileSync(file,emulated.image,{mode:0o700});
    for(const cpu of ["qemu64","Haswell"]){
      const r=spawnSync("qemu-x86_64",["-cpu",cpu,file],{input:frame,timeout:15000});
      assert.equal(r.status,0,r.stderr?.toString());assert.deepEqual(r.stdout,expected);
    }
  }
  assert.throws(()=>verifyNativeLinuxExecutable(p,name,variants[2].image,{regionOptions:variants[0].opts,isolate:true}),/record body differs|kernel entry relocation/);
}));


test("vector tails, exact comparisons, affine captures and invariant schedules preserve complete regions",{skip:!linux},()=>temporary(dir=>{
  const p=compileNative(
    "fn choose(a:int,b:int,i:int)->int=(u32(a)>u32(b) && i!=3) || u32(a)==0 ? u32_add(a,i) : u32_mul_hi(a,b); "+
    "fn step(s:ints,i:int,d:int,a:int,t:int)->ints=ints_set(s,d+i,choose(ints_get(s,a+i,17),ints_get(s,t,31),i)); "+
    "fn f(s:ints,n:int,x:int,y:int,a:int,t:int)->ints=iterate(step,n,s,2*x-y,a,t); "+
    "fn all_step(s:ints,i:int)->ints=ints_set(s,i,ints_get(s,i,0)>2147483648?u32_add(ints_get(s,i,0),1):u32_xor(ints_get(s,i,0),305419896)); "+
    "fn all(s:ints)->ints=iterate(all_step,ints_len(s),s); "+
    "fn bad_step(s:ints,i:int,x:int)->ints=ints_set(s,i,x<4294967295?u32(1):u32(2)); "+
    "fn bad(s:ints,x:int)->ints=iterate(bad_step,32,s,x);");
  const variants=["avx2","auto"];
  for(const mode of variants){
    const opts={kind:"u32",memoryChecks:"admitted",vectorization:mode,entryDomains:{
      n:[-100,1050],x:[-9007199254740991,9007199254740991],y:[-9007199254740991,9007199254740991],
      a:[-100,2000],t:[-100,2000]}},art=compileNativeLinuxExecutable(p,"f",{regionOptions:opts,isolate:true}),file=join(dir,mode);
    writeFileSync(file,art.image,{mode:0o700});
    const projection=art.manifest.kernel.machine.internalProjections.find(x=>x.function==="f");
    assert.equal(projection.tail,"masked-final-quantum");assert.ok(projection.comparisons>0);
    assert.equal(projection.coordinateSlots,3);assert.ok(projection.schedules.every(s=>s.invariantRegisters>0&&s.destructiveReuse>0&&s.peakRegisters<=16));
    for(const n of [0,1,7,8,9,15,16,17,23,31,32,33,63,64,65]){
      for(const [x,y,a,t] of [[75,50,0,199],[0,0,0,199],[50,99,0,199],[75,50,0,105],[0,1,0,199],
        [9007199254740991,-9007199254740991,0,199],[51,2,0,200]]){
        const s=Array.from({length:200},(_,i)=>i%5===0?0xffffffff:Math.imul(i+17,2654435761)>>>0),
          q=spawnSync(file,[],{input:input("u32",[s],[n,x,y,a,t]),timeout:10000});
        assert.equal(q.status,0,JSON.stringify({mode,n,x,y,a,t,signal:q.signal}));
        assert.deepEqual(output("u32",q.stdout),runNativeProgram(p,"f",{s,n,x,y,a,t}));
      }
    }
    const whole=compileNativeLinuxExecutable(p,"all",{regionOptions:{kind:"u32",memoryChecks:"admitted",vectorization:mode}}),
      wholeFile=join(dir,mode+"-whole");
    assert.equal(whole.manifest.kernel.machine.internalProjections[0].count,"length");
    writeFileSync(wholeFile,whole.image,{mode:0o700});
    for(const n of [0,1,7,8,9,15,16,17,31,33,65,1023,1024,1025]){
      const s=Array.from({length:n},(_,i)=>Math.imul(i+19,2654435761)>>>0),frame=input("u32",[s]),
        q=spawnSync(wholeFile,[],{input:frame,timeout:10000});
      assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),runNativeProgram(p,"all",{s}));
    }
    if(qemuAvailable){
      const s=Array.from({length:33},(_,i)=>Math.imul(i+11,2654435761)>>>0);
      for(const cpu of ["qemu64","Haswell"]){
        const q=spawnSync("qemu-x86_64",["-cpu",cpu,wholeFile],{input:input("u32",[s]),timeout:15000});
        assert.equal(q.status,0,q.stderr?.toString());assert.deepEqual(output("u32",q.stdout),runNativeProgram(p,"all",{s}));
      }
    }
  }
  // An arbitrary i64 comparison cannot be silently narrowed to a word.
  const b=compileNativeLinuxExecutable(p,"bad",{regionOptions:{kind:"u32",vectorization:"auto"}});
  assert.equal(b.manifest.kernel.machine.internalProjections,undefined);
}));

const gccAvailable=linux&&spawnSync("gcc",["--version"],{timeout:3000}).status===0;
test("inactive SIMD lanes never access a protected page after the admitted region",{skip:!gccAvailable},()=>temporary(dir=>{
  const p=compileNative("fn step(s:ints,i:int)->ints=ints_set(s,i,ints_get(s,i,0)>2147483648?u32_add(ints_get(s,i,0),1):u32_xor(ints_get(s,i,0),305419896)); fn f(s:ints)->ints=iterate(step,ints_len(s),s);");
  const c=join(dir,"guard.c"),binary=join(dir,"guard");
  writeFileSync(c,`#define _GNU_SOURCE
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <unistd.h>
typedef struct { uint64_t value,status; } result;
typedef result (*fn)(void *,uint64_t,const uint64_t *);
int main(int argc,char **argv) {
  if(argc!=3)return 10;
  FILE *f=fopen(argv[1],"rb"); if(!f)return 11;
  if(fseek(f,0,SEEK_END))return 12; long size=ftell(f); rewind(f);
  if(size<=0)return 13;
  unsigned char *code=mmap(0,size,PROT_READ|PROT_WRITE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
  if(code==MAP_FAILED||fread(code,1,size,f)!=(size_t)size)return 14;
  fclose(f); if(mprotect(code,size,PROT_READ|PROT_EXEC))return 15;
  fn run=(fn)(code+strtoul(argv[2],0,10));
  long page=sysconf(_SC_PAGESIZE);
  unsigned char *arena=mmap(0,3*page,PROT_NONE,MAP_PRIVATE|MAP_ANONYMOUS,-1,0);
  if(arena==MAP_FAILED||mprotect(arena+page,page,PROT_READ|PROT_WRITE))return 16;
  for(unsigned n=8;n<=page/4;n++){
    if(n>65&&n<page/4-33)continue;
    uint32_t *s=(uint32_t *)(arena+2*page-4*n);
    for(unsigned i=0;i<n;i++)s[i]=(i+19)*UINT32_C(2654435761);
    uint64_t args[2]={n,0}; result r=run(s,4*n,args);
    if(r.status||r.value!=1)return 17;
    for(unsigned i=0;i<n;i++){
      uint32_t x=(i+19)*UINT32_C(2654435761);
      uint32_t expected=x>UINT32_C(2147483648)?x+1:x^UINT32_C(305419896);
      if(s[i]!=expected)return 18;
    }
  }
  munmap(arena,3*page); munmap(code,size); return 0;
}`);
  const built=spawnSync("gcc",["-O2","-std=c11",c,"-o",binary],{encoding:"utf8",timeout:15000});
  assert.equal(built.status,0,built.stderr);
  for(const vectorization of ["scalar","avx2","auto"]){
    const k=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],entries:["f"],
      target:"x86_64-sysv",relocatable:true,multiRegion:true,memoryChecks:"admitted",vectorization}),
      file=join(dir,vectorization+".bin");
    writeFileSync(file,k.bytes);
    if(vectorization!=="scalar")assert.equal(k.machine.internalProjections[0].count,"length");
    const q=spawnSync(binary,[file,String(k.entrypoints.f)],{timeout:15000});
    assert.equal(q.status,0,JSON.stringify({vectorization,signal:q.signal,error:q.error?.message}));
  }
}));

test("resident timing reuses the common confirmed ranking and replays only regenerated candidates",{skip:!linux},async()=>{
  const p=compileNative("fn step(s:ints,i:int)->ints=ints_set(s,i,u32_add(u32_mul_hi(ints_get(s,i,0),2654435761),u32_rotl(ints_get(s,i,0),13))); fn map(s:ints)->ints=iterate(step,ints_len(s),s); fn round(s:ints,i:int)->ints=map(s); fn f(s:ints)->ints=iterate(round,8,s);"),
    regionOptions={kind:"u32",memoryChecks:"admitted",vectorization:"scalar",resident:{capacityBytes:8192}},
    make=(n,seed)=>input("u32",[Array.from({length:n},(_,i)=>Math.imul(i+seed,2654435761)>>>0)]),
    corpora=[[make(1023,7),make(1024,11)],[make(1537,19),make(2048,23)]];
  const selected=await benchmarkNativeResidentRecord(p,"f",{regionOptions,corpora,repeats:5,timeout:10000}),r=selected.timing.receipt;
  assert.ok(r);assert.equal(r.id,hashObject(r.body));
  assert.equal(r.body.corpora.length,2);
  assert.ok(r.body.context.candidates.length>=3);
  assert.ok(r.body.context.candidates.some(c=>c.routes.some(route=>route.vectorization!=="scalar"&&route.loopFusion)));
  assert.ok(r.body.context.candidates.some(c=>c.routes.some(route=>route.vectorization!=="scalar"&&!route.loopFusion)));
  assert.equal(selected.manifest.imageHash,r.body.selected);
  const replay=await replayNativeResidentRecordTiming(p,"f",{regionOptions,receipt:r});
  assert.deepEqual(replay.image,selected.image);
  assert.equal(replay.timing.status,"replayed");
  const w=openNativeResidentExecution(p,"f",replay.image,{verification:replay.verification,timeout:10000});
  try{
    const frame=make(33,29),s=Array.from({length:33},(_,i)=>Math.imul(i+29,2654435761)>>>0),
      q=await w.run(frame);
    assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),runNativeProgram(p,"f",{s}));
    await w.close();
  }finally{await w.abort();}
  const tampered=structuredClone(r);tampered.body.selected="invalid";
  await assert.rejects(replayNativeResidentRecordTiming(p,"f",{regionOptions,receipt:tampered}),/timing receipt/);
  const foreign=structuredClone(r);foreign.body.context.environment="foreign";foreign.id=hashObject(foreign.body);
  await assert.rejects(replayNativeResidentRecordTiming(p,"f",{regionOptions,receipt:foreign}),/foreign resident timing/);
  const inconsistent=structuredClone(r);
  inconsistent.body.selected=r.body.context.candidates.find(c=>c.id!==r.body.selected).id;
  inconsistent.id=hashObject(inconsistent.body);
  await assert.rejects(replayNativeResidentRecordTiming(p,"f",{regionOptions,receipt:inconsistent}),/selection mismatch/);
  await assert.rejects(benchmarkNativeResidentRecord(p,"f",{regionOptions,corpora:[corpora[0],corpora[0]]}),/must differ/);
});


async function compareWordPlans(p,name,domains,cases,check,capacityBytes=800){
  const base={kind:"u32",entryDomains:domains,resident:{capacityBytes},memoryChecks:"admitted"},
    modes=[{vectorization:"scalar"},{vectorization:"avx2"},{vectorization:"auto"},{vectorization:"auto",loopFusion:false}],
    variants=modes.map(mode=>{
      const options={...base,...mode},art=compileNativeLinuxExecutable(p,name,{regionOptions:options,isolate:true});
      assert.deepEqual(verifyNativeLinuxExecutable(p,name,art.image,{regionOptions:options,isolate:true}),art.manifest);
      return {options,...art};
    }),workers=[];
  try{
    check(variants);
    for(const v of variants)workers.push(openNativeResidentExecution(p,name,v.image,{verification:{regionOptions:v.options},timeout:10000}));
    for(const {s,args,expected} of cases){
      const frame=input("u32",[s],Object.values(args)),want=expected??runNativeProgram(p,name,{s,...args});
      for(let i=0;i<workers.length;i++){
        const q=await workers[i].run(frame);
        assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),want,JSON.stringify({name,mode:modes[i],args}));
      }
    }
    await Promise.all(workers.map(w=>w.close()));
  }finally{await Promise.all(workers.map(w=>w.abort()));}
}

test("whole-graph fusion forwards exact lane versions and retains dynamic alias and extent semantics",{skip:!linux},async()=>{
  const p=compileNative(
    "fn first(s:ints,i:int,a:int)->ints=ints_set(s,a+i,u32_add(ints_get(s,a+i,0),17)); "+
    "fn a_map(s:ints,n:int,a:int)->ints=iterate(first,n,s,a); "+
    "fn second(s:ints,i:int,a:int,b:int)->ints=ints_set(s,b+i,u32_rotl(u32_xor(ints_get(s,a+i,0),ints_get(s,b+i,0)),7)); "+
    "fn b_map(s:ints,n:int,a:int,b:int)->ints=iterate(second,n,s,a,b); "+
    "fn third(s:ints,i:int,a:int,b:int)->ints=ints_set(s,a+i,u32_mul_hi(ints_get(s,a+i,0),ints_get(s,b+i,0))); "+
    "fn c_map(s:ints,n:int,a:int,b:int)->ints=iterate(third,n,s,a,b); "+
    "fn f(s:ints,n:int,a:int,b:int)->ints=c_map(b_map(a_map(s,n,a),n,a,b),n,a,b); "+
    "fn sep(s:ints,n:int)->ints=b_map(a_map(s,n,0),n,0,n); "+
    "fn diff(s:ints,n:int)->ints=b_map(a_map(s,n,0),n+1,0,n);");
  const domains={n:[-1,100],a:[-100,200],b:[-100,200]},cases=[];
  for(const n of [-1,0,7,8,9,16,17,33,100])for(const [a,b,count] of [[0,100,200],[0,0,200],[0,1,200],
    [1,0,200],[-1,100,200],[0,101,200],[0,100,199],[0,100,0]]){
    const s=Array.from({length:count},(_,i)=>Math.imul(i+17,2654435761)>>>0);cases.push({s,args:{n,a,b}});
  }
  await compareWordPlans(p,"f",domains,cases,variants=>{
    for(const v of variants.slice(1,3)){
      const f=v.manifest.kernel.machine.internalProjections.find(q=>q.function==="f");
      assert.equal(f.fusion.stages,3);assert.equal(f.fusion.forwardedReads,3);assert.equal(f.fusion.eliminatedStores,1);
      assert.ok(f.admission.dynamicDependences>0);
    }
    assert.ok(!variants[3].manifest.kernel.machine.internalProjections.some(q=>q.fusion||q.recurrence));
  });
  const options={kind:"u32",entryDomains:{n:[0,100]},vectorization:"auto",memoryChecks:"admitted"},
    separated=compileNativeLinuxExecutable(p,"sep",{regionOptions:options}),
    proof=separated.manifest.kernel.machine.internalProjections.find(q=>q.function==="sep");
  assert.equal(proof.admission.dynamicDependences,0);assert.ok(proof.admission.staticDependences>0);
  const different=compileNativeLinuxExecutable(p,"diff",{regionOptions:options});
  assert.ok(!different.manifest.kernel.machine.internalProjections.some(q=>q.function==="diff"&&q.fusion));
});

test("register-carried recurrence preserves simultaneous updates, arbitrary round count and last-round elimination",{skip:!linux},async()=>{
  const p=compileNative(
    "fn mix_lane(s:ints,i:int,a:int,b:int,r:int)->ints=ints_set(ints_set(s,a+i,u32_add(ints_get(s,b+i,0),r)),b+i,u32_xor(ints_get(s,a+i,0),r)); "+
    "fn mix_map(s:ints,n:int,a:int,b:int,r:int)->ints=iterate(mix_lane,n,s,a,b,r); "+
    "fn mix_round(s:ints,r:int,n:int,a:int,b:int)->ints=mix_map(s,n,a,b,r); "+
    "fn mix(s:ints,n:int,rounds:int,a:int,b:int)->ints=iterate(mix_round,rounds,s,n,a,b); "+
    "fn swap_lane(s:ints,i:int,a:int,b:int)->ints=ints_set(ints_set(s,a+i,ints_get(s,b+i,0)),b+i,ints_get(s,a+i,0)); "+
    "fn swap_map(s:ints,n:int,a:int,b:int)->ints=iterate(swap_lane,n,s,a,b); "+
    "fn swap_round(s:ints,r:int,n:int,a:int,b:int)->ints=swap_map(s,n,a,b); "+
    "fn swap(s:ints,n:int,rounds:int,a:int,b:int)->ints=iterate(swap_round,rounds,s,n,a,b); "+
    "fn last_lane(s:ints,i:int,a:int,b:int,r:int)->ints=ints_set(s,a+i,u32_add(ints_get(s,b+i,0),u32_add(i,r))); "+
    "fn last_map(s:ints,n:int,a:int,b:int,r:int)->ints=iterate(last_lane,n,s,a,b,r); "+
    "fn last_round(s:ints,r:int,n:int,a:int,b:int)->ints=last_map(s,n,a,b,r); "+
    "fn last(s:ints,n:int,rounds:int,a:int,b:int)->ints=iterate(last_round,rounds,s,n,a,b);");
  const domains={n:[-1,100],rounds:[-1,1000],a:[-100,200],b:[-100,200]},cases=[];
  for(const n of [0,7,8,9,16,17,33,100])for(const rounds of [-1,0,1,2,3,17,65])
    for(const [a,b,count] of [[0,100,200],[0,0,200],[0,1,200],[-1,100,200],[0,100,199]]){
      const s=Array.from({length:count},(_,i)=>Math.imul(i+17,2654435761)>>>0);cases.push({s,args:{n,rounds,a,b}});
    }
  for(const name of ["mix","swap","last"])await compareWordPlans(p,name,domains,cases,variants=>{
    for(const v of variants.slice(1,3)){
      const r=v.manifest.kernel.machine.internalProjections.find(q=>q.function===name).recurrence;
      assert.equal(r.carriers,name==="mix"?2:0);assert.equal(r.roundCount,"parameter");
      assert.equal(r.execution,name==="last"?"last-round-only":name==="swap"?"shared-coupled-affine-power":"register-clock");
    }
    assert.ok(!variants[3].manifest.kernel.machine.internalProjections.some(q=>q.recurrence));
  });
});

test("independent modular translations eliminate the outer mathematical clock",{skip:!linux},async()=>{
  const p=compileNative(
    "fn lane(s:ints,i:int,n:int)->ints=ints_set(ints_set(ints_set(s,i,u32_add(ints_get(s,i,0),u32_add(i,19))),n+i,u32_sub(ints_get(s,n+i,0),u32_mul(i,7))),2*n+i,u32_xor(ints_get(s,2*n+i,0),u32_add(i,305419896))); "+
    "fn map(s:ints,n:int)->ints=iterate(lane,n,s,n); "+
    "fn step(s:ints,r:int,n:int)->ints=map(s,n); "+
    "fn f(s:ints,n:int,rounds:int)->ints=iterate(step,rounds,s,n); "+
    "fn whole_lane(s:ints,i:int)->ints=ints_set(s,i,u32_add(ints_get(s,i,0),1)); "+
    "fn whole(s:ints)->ints=iterate(whole_lane,ints_len(s),s);");
  const domains={n:[0,100],rounds:[-1,65535]},cases=[];
  for(const n of [0,7,8,9,16,17,33,65])for(const rounds of [-1,0,1,2,3,17,65]){
    const s=Array.from({length:3*n},(_,i)=>Math.imul(i+17,2654435761)>>>0);cases.push({s,args:{n,rounds}});
  }
  await compareWordPlans(p,"f",domains,cases,variants=>{
    for(const v of variants.slice(1,3)){
      const q=v.manifest.kernel.machine.internalProjections.find(q=>q.function==="f");
      assert.equal(q.recurrence.execution,"independent-modular-translations");assert.equal(q.recurrence.foldedCarriers,3);
      assert.equal(q.admission.dynamicDependences,0);
    }
  });
  const opts={kind:"u32",entryDomains:domains,resident:{capacityBytes:800},memoryChecks:"admitted",vectorization:"auto"},
    art=compileNativeLinuxExecutable(p,"f",{regionOptions:opts,isolate:true}),
    w=openNativeResidentExecution(p,"f",art.image,{verification:{regionOptions:opts},timeout:10000});
  try{
    const n=33,rounds=65535,s=Array.from({length:3*n},(_,i)=>Math.imul(i+7,2654435761)>>>0),
      expected=s.map((v,i)=>{
        const x=BigInt(v),j=BigInt(i%n),r=BigInt(rounds);
        return BigInt.asUintN(32,i<n?x+r*(j+19n):i<2*n?x-r*j*7n:x^(r%2n?(j+305419896n):0n));
      });
    const q=await w.run(input("u32",[s],[n,rounds]));assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),expected);
    await w.close();
  }finally{await w.abort();}
  const whole=compileNativeLinuxExecutable(p,"whole",{regionOptions:{kind:"u32",vectorization:"auto",memoryChecks:"admitted"}});
  assert.equal(whole.manifest.kernel.machine.internalProjections[0].admission.dynamicSpans,0);
});


// An independent telescoping identity gives the exact integer moments,
// including counts too large for a sequential reference evaluation.
function exactClockMoments(n,degree){
  const sums=[n];
  for(let k=1;k<=degree;k++){
    let numerator=n**BigInt(k+1),choose=1n;
    for(let j=0;j<k;j++){
      numerator-=choose*sums[j];
      choose=choose*BigInt(k+1-j)/BigInt(j+1);
    }
    assert.equal(numerator%BigInt(k+1),0n);
    sums.push(numerator/BigInt(k+1));
  }
  return sums;
}
const asWord=n=>BigInt.asUintN(32,n);
test("every certified word clock moment retains the exact denominator at maximum word counts",()=>{
  for(const n of [0n,1n,2n,3n,17n,257n,65535n,2147483648n,4294967295n]){
    const expected=exactClockMoments(n,32);
    for(let k=0;k<=32;k++){
      const m=wordClockMoment(k);assert.ok(m?.certificate);
      let x=0n;
      for(const c of m.coefficients.slice().reverse())x=BigInt.asUintN(64,x*n+BigInt(c));
      assert.equal(asWord((x>>BigInt(m.shift))*BigInt(m.inverse)),asWord(expected[k]),`${n}/${k}`);
    }
  }
});
function denseWordPower(matrix,count){
  const n=matrix.length,mul=(a,b)=>a.map(row=>Array.from({length:n},(_,j)=>asWord(row.reduce((v,x,k)=>v+x*b[k][j],0n))));
  let r=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1n:0n));
  while(count>0n){if(count&1n)r=mul(r,matrix);matrix=mul(matrix,matrix);count>>=1n;}
  return r;
}
test("affine word powering and clock polynomials preserve scalar semantics and eliminate large outer clocks",{skip:!linux},async()=>{
  const p=compileNative(
    "fn a_lane(s:ints,i:int,n:int)->ints=ints_set(s,i,u32_add(u32_mul(ints_get(s,i,0),ints_get(s,n+i,0)),ints_get(s,2*n+i,0))); "+
    "fn a_map(s:ints,n:int)->ints=iterate(a_lane,n,s,n); fn a_step(s:ints,r:int,n:int)->ints=a_map(s,n); "+
    "fn a(s:ints,n:int,rounds:int)->ints=iterate(a_step,rounds,s,n); "+
    "fn c_lane(s:ints,i:int,n:int,r:int)->ints=ints_set(s,i,u32_add(ints_get(s,i,0),u32_add(u32_mul(ints_get(s,n+i,0),u32_mul(r,r)),u32_mul(ints_get(s,2*n+i,0),r)))); "+
    "fn c_map(s:ints,n:int,r:int)->ints=iterate(c_lane,n,s,n,r); fn c_step(s:ints,r:int,n:int)->ints=c_map(s,n,r); "+
    "fn c(s:ints,n:int,rounds:int)->ints=iterate(c_step,rounds,s,n); "+
    "fn bad_lane(s:ints,i:int,n:int)->ints=ints_set(s,i,u32_mul_hi(ints_get(s,i,0),ints_get(s,i,0))); "+
    "fn bad_map(s:ints,n:int)->ints=iterate(bad_lane,n,s,n); fn bad_step(s:ints,r:int,n:int)->ints=bad_map(s,n); "+
    "fn bad(s:ints,n:int,rounds:int)->ints=iterate(bad_step,rounds,s,n);");
  const domains={n:[0,65],rounds:[-1,4294967295]},cases=[];
  for(const n of [0,7,8,9,16,17,33,65])for(const rounds of [-1,0,1,2,3,17,65]){
    const s=Array.from({length:3*n},(_,i)=>i%13===0?0:i%17===0?4294967295:Math.imul(i+19,2654435761)>>>0);
    cases.push({s,args:{n,rounds}});
    if(n>0)cases.push({s:s.slice(0,-1),args:{n,rounds}});
  }
  for(const [name,execution] of [["a","independent-modular-affine-power"],["c","certified-clock-polynomial-sum"],["bad","register-clock"]]){
    await compareWordPlans(p,name,domains,cases,variants=>{
      for(const v of variants.slice(1,3)){
        const rec=v.manifest.kernel.machine.internalProjections.find(q=>q.function===name).recurrence;
        assert.equal(rec.execution,execution);
        if(name==="c")assert.deepEqual(rec.moments.map(m=>m.degree),[1,2]);
      }
    },780);
  }
  if(/\bavx2\b/.test(readFileSync("/proc/cpuinfo","utf8"))){
    const n=33,rounds=4294967295,s=Array.from({length:3*n},(_,i)=>Math.imul(i+19,2654435761)>>>0),
      moment=exactClockMoments(BigInt(rounds),2);
    for(const name of ["a","c"]){
      const o={kind:"u32",entryDomains:domains,resident:{capacityBytes:780},memoryChecks:"admitted",vectorization:"auto"},
        a=compileNativeLinuxExecutable(p,name,{regionOptions:o,isolate:true}),
        w=openNativeResidentExecution(p,name,a.image,{verification:{regionOptions:o},timeout:10000});
      try{
        const expected=s.map(BigInt);
        for(let i=0;i<n;i++){
          const [x,k,b]=[s[i],s[n+i],s[2*n+i]].map(BigInt);
          if(name==="a"){
            const m=denseWordPower([[k,b],[0n,1n]],BigInt(rounds));
            expected[i]=asWord(m[0][0]*x+m[0][1]);
          }else expected[i]=asWord(x+k*moment[2]+b*moment[1]);
        }
        const q=await w.run(input("u32",[s],[n,rounds]));assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),expected);
        await w.close();
      }finally{await w.abort();}
    }
  }
});
test("coupled constant affine matrices are powered once per entry or at compilation",{skip:!linux},async()=>{
  const p=compileNative(
    "fn lane(s:ints,i:int,n:int)->ints=ints_set(ints_set(s,i,u32_add(u32_add(ints_get(s,i,0),ints_get(s,n+i,0)),ints_get(s,2*n+i,0))),n+i,u32_add(u32_mul(ints_get(s,i,0),3),u32_sub(ints_get(s,3*n+i,0),ints_get(s,n+i,0)))); "+
    "fn map(s:ints,n:int)->ints=iterate(lane,n,s,n); fn step(s:ints,r:int,n:int)->ints=map(s,n); "+
    "fn f(s:ints,n:int,rounds:int)->ints=iterate(step,rounds,s,n); fn fixed(s:ints,n:int)->ints=iterate(step,65535,s,n);");
  const domains={n:[0,65],rounds:[-1,4294967295]},cases=[];
  for(const n of [0,7,8,9,16,17,33,65])for(const rounds of [-1,0,1,2,3,17,65]){
    const s=Array.from({length:4*n},(_,i)=>Math.imul(i+19,2654435761)>>>0);cases.push({s,args:{n,rounds}});
    if(n>0)cases.push({s:s.slice(0,-1),args:{n,rounds}});
  }
  await compareWordPlans(p,"f",domains,cases,variants=>{
    for(const v of variants.slice(1,3)){
      const r=v.manifest.kernel.machine.internalProjections.find(q=>q.function==="f").recurrence;
      assert.equal(r.execution,"shared-coupled-affine-power");assert.equal(r.matrixWidth,2);
      assert.equal(r.matrixPreparation,"once-per-entry-binary-power");
    }
  },1040);
  const matrix=[[1n,1n,1n,0n],[3n,4294967295n,0n,1n],[0n,0n,1n,0n],[0n,0n,0n,1n]];
  for(const n of [0n,1n,2n,3n,65535n,4294967295n])
    assert.deepEqual(wordAffineMatrixPower({width:2,rows:[[1,1],[3,4294967295]]},n),
      denseWordPower(matrix,n).slice(0,2).map(row=>row.map(Number)));
  if(/\bavx2\b/.test(readFileSync("/proc/cpuinfo","utf8"))){
    for(const [name,rounds] of [["f",4294967295],["fixed",65535]]){
      const n=33,s=Array.from({length:4*n},(_,i)=>Math.imul(i+19,2654435761)>>>0),
        m=denseWordPower(matrix,BigInt(rounds)),expected=s.map(BigInt);
      for(let i=0;i<n;i++)for(let j=0;j<2;j++)expected[j*n+i]=asWord(m[j].reduce((a,c,k)=>a+c*BigInt(s[k*n+i]),0n));
      const o={kind:"u32",entryDomains:name==="f"?domains:{n:[0,65]},resident:{capacityBytes:1040},memoryChecks:"admitted",vectorization:"auto"},
        a=compileNativeLinuxExecutable(p,name,{regionOptions:o,isolate:true}),
        w=openNativeResidentExecution(p,name,a.image,{verification:{regionOptions:o},timeout:10000});
      try{
        const rec=a.manifest.kernel.machine.internalProjections.find(q=>q.function===name).recurrence;
        assert.equal(rec.matrixPreparation,name==="f"?"once-per-entry-binary-power":"compile-time-binary-power");
        const q=await w.run(input("u32",[s],name==="f"?[n,rounds]:[n]));assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),expected);
        await w.close();
      }finally{await w.abort();}
    }
  }
});


test("finite word polynomial functions compose exactly in the 34-dimensional falling-factorial quotient",()=>{
  assert.equal(wordPolynomialDimension,34);
  const f=[0,1,1],g=[1,1,2],composition=composeWordPolynomialFunctions(f,g),seeds=[0n,1n,2n,3n,31n,32n,33n,34n,65535n,2147483648n,4294967295n];
  for(const x of seeds){
    const y=asWord(1n+x+2n*x*(x-1n));
    assert.equal(evaluateWordPolynomialFunction(composition,x),asWord(y*y));
  }
  const final=powerWordPolynomialFunction(f,4294967295n);
  for(const x of seeds)assert.equal(evaluateWordPolynomialFunction(final,x),x&1n);
  for(let k=0;k<=32;k++){
    const m=wordBinomialMoment(k);assert.ok(m?.certificate);
    for(const n of [0n,1n,2n,3n,17n,32n,65535n,4294967295n]){
      let numerator=0n,choose=1n;
      for(const c of m.coefficients.slice().reverse())numerator=BigInt.asUintN(64,numerator*n+BigInt(c));
      for(let i=1n;i<=BigInt(k);i++)choose=choose*(n-i+1n)/i;
      assert.equal(asWord((numerator>>BigInt(m.shift))*BigInt(m.inverse)),asWord(choose));
    }
  }
});

test("nonlinear polynomial maps use exact universal periods, binary function powers and static composition",{skip:!linux},async()=>{
  const p=compileNative(
    "fn square_lane(s:ints,i:int)->ints=ints_set(s,i,u32_mul(ints_get(s,i,0),ints_get(s,i,0))); "+
    "fn square_map(s:ints,n:int)->ints=iterate(square_lane,n,s); fn square_step(s:ints,r:int,n:int)->ints=square_map(s,n); "+
    "fn square(s:ints,n:int,rounds:int)->ints=iterate(square_step,rounds,s,n); fn fixed(s:ints,n:int)->ints=iterate(square_step,65535,s,n); "+
    "fn flip_lane(s:ints,i:int)->ints=ints_set(s,i,u32_add(u32_mul(ints_get(s,i,0),ints_get(s,i,0)),1)); "+
    "fn flip_map(s:ints,n:int)->ints=iterate(flip_lane,n,s); fn flip_step(s:ints,r:int,n:int)->ints=flip_map(s,n); "+
    "fn flip(s:ints,n:int,rounds:int)->ints=iterate(flip_step,rounds,s,n); "+
    "fn binary_lane(s:ints,i:int)->ints=ints_set(s,i,u32_add(u32_add(ints_get(s,i,0),u32_mul(2,u32_mul(ints_get(s,i,0),ints_get(s,i,0)))),1)); "+
    "fn binary_map(s:ints,n:int)->ints=iterate(binary_lane,n,s); fn binary_step(s:ints,r:int,n:int)->ints=binary_map(s,n); "+
    "fn binary(s:ints,n:int,rounds:int)->ints=iterate(binary_step,rounds,s,n);");
  const domains={n:[0,65],rounds:[-1,4294967295]},cases=[];
  for(const n of [0,7,8,9,16,17,33,65])for(const rounds of [-1,0,1,2,3,17,30,31,32,65,129]){
    const s=Array.from({length:n},(_,i)=>i%11===0?0:i%13===0?4294967295:Math.imul(i+19,2654435761)>>>0);
    cases.push({s,args:{n,rounds}});
    if(n>0)cases.push({s:s.slice(0,-1),args:{n,rounds}});
  }
  for(const [name,kind,period] of [["square","period",1],["flip","period",2],["binary","binary",undefined]]){
    await compareWordPlans(p,name,domains,cases,variants=>{
      for(const v of variants.slice(1,3)){
        const q=v.manifest.kernel.machine.internalProjections.find(q=>q.function===name);
        assert.equal(q.recurrence.execution,"finite-word-polynomial-functions");
        assert.equal(q.recurrence.functions[0].kind,kind);assert.equal(q.recurrence.functions[0].period,period);
        assert.equal(q.polynomialTables.unique,1); // shared between both widths
        if(name==="square")assert.equal(q.recurrence.functions[0].transient,30);
      }
    },260);
  }
  if(/\bavx2\b/.test(readFileSync("/proc/cpuinfo","utf8"))){
    const n=33,s=Array.from({length:n},(_,i)=>Math.imul(i+19,2654435761)>>>0);
    for(const [name,rounds] of [["square",4294967295],["flip",4294967295],["fixed",65535]]){
      const opts={kind:"u32",entryDomains:name==="fixed"?{n:[0,65]}:domains,resident:{capacityBytes:260},memoryChecks:"admitted",vectorization:"auto"},
        a=compileNativeLinuxExecutable(p,name,{regionOptions:opts,isolate:true}),
        w=openNativeResidentExecution(p,name,a.image,{verification:{regionOptions:opts},timeout:10000});
      try{
        const expected=name==="flip"?s.map(x=>{
          let v=BigInt(x);for(let i=0;i<65;i++)v=asWord(v*v+1n);return v;
        }):s.map(x=>BigInt(x&1));
        const q=await w.run(input("u32",[s],name==="fixed"?[n]:[n,rounds]));
        assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),expected);
        if(name==="fixed")assert.equal(a.manifest.kernel.machine.internalProjections.find(q=>q.function===name).recurrence.functions[0].kind,"static");
        await w.close();
      }finally{await w.abort();}
    }
  }
});

test("nonlinear lifted states and per-bit truth tables eliminate repeated updates without assuming a field",{skip:!linux},async()=>{
  const p=compileNative(
    "fn bits_lane(s:ints,i:int,n:int)->ints=ints_set(s,i,u32_xor(u32_and(ints_get(s,i,0),ints_get(s,n+i,0)),ints_get(s,2*n+i,0))); "+
    "fn bits_map(s:ints,n:int)->ints=iterate(bits_lane,n,s,n); fn bits_step(s:ints,r:int,n:int)->ints=bits_map(s,n); "+
    "fn bits(s:ints,n:int,rounds:int)->ints=iterate(bits_step,rounds,s,n); "+
    "fn lift_lane(s:ints,i:int,n:int)->ints=ints_set(ints_set(s,i,u32_add(ints_get(s,i,0),u32_mul(ints_get(s,n+i,0),ints_get(s,n+i,0)))),n+i,u32_add(ints_get(s,n+i,0),ints_get(s,2*n+i,0))); "+
    "fn lift_map(s:ints,n:int)->ints=iterate(lift_lane,n,s,n); fn lift_step(s:ints,r:int,n:int)->ints=lift_map(s,n); "+
    "fn lift(s:ints,n:int,rounds:int)->ints=iterate(lift_step,rounds,s,n);");
  const domains={n:[0,65],rounds:[-1,4294967295]},cases=[];
  for(const n of [0,7,8,9,16,17,33,65])for(const rounds of [-1,0,1,2,3,17,65]){
    const s=Array.from({length:3*n},(_,i)=>i%7===0?0:i%11===0?4294967295:Math.imul(i+19,2654435761)>>>0);
    cases.push({s,args:{n,rounds}});if(n>0)cases.push({s:s.slice(0,-1),args:{n,rounds}});
  }
  for(const [name,execution] of [["bits","independent-bitwise-truth-tables"],["lift","certified-lifted-binomial"]]){
    await compareWordPlans(p,name,domains,cases,variants=>{
      for(const v of variants.slice(1,3)){
        const rec=v.manifest.kernel.machine.internalProjections.find(q=>q.function===name).recurrence;
        assert.equal(rec.execution,execution);
        if(name==="lift"){assert.equal(rec.lift.depth,3);assert.equal(rec.lift.coordinates,4);}
      }
    },780);
  }
  if(/\bavx2\b/.test(readFileSync("/proc/cpuinfo","utf8"))){
    const n=33,rounds=4294967295,s=Array.from({length:3*n},(_,i)=>Math.imul(i+19,2654435761)>>>0),N=BigInt(rounds);
    for(const name of ["bits","lift"]){
      const opts={kind:"u32",entryDomains:domains,resident:{capacityBytes:780},memoryChecks:"admitted",vectorization:"auto"},
        a=compileNativeLinuxExecutable(p,name,{regionOptions:opts,isolate:true}),
        w=openNativeResidentExecution(p,name,a.image,{verification:{regionOptions:opts},timeout:10000});
      try{
        const expected=s.map(BigInt);
        for(let i=0;i<n;i++){
          const [x,y,b]=[s[i],s[n+i],s[2*n+i]].map(BigInt);
          if(name==="bits")expected[i]=asWord((x&y)^b);
          else{
            expected[i]=asWord(x+N*y*y+y*b*N*(N-1n)+b*b*N*(N-1n)*(2n*N-1n)/6n);
            expected[n+i]=asWord(y+N*b);
          }
        }
        const q=await w.run(input("u32",[s],[n,rounds]));assert.equal(q.status,0);assert.deepEqual(output("u32",q.stdout),expected);
        await w.close();
      }finally{await w.abort();}
    }
  }
});


// Independent reference arithmetic for the portable, source-owned
// polynomial kernel. Do not use its normalization or evaluator as oracle.
function referenceWordFunction(p,x){
  let value=0n;
  for(let k=p.length-1;k>=0;k--)value=asWord(BigInt(p[k])+(BigInt(x)-BigInt(k))*value);
  return value;
}
test("GS-owned polynomial composition uses the same exact quotient across portable calls",()=>{
  const source=readFileSync(new URL("../src/selfhost/word-polynomial.gs",import.meta.url),"utf8"),
    p=compileNative(source),module=new WebAssembly.Module(Buffer.from(wordPolynomialHex,"hex")),
    memory=new WebAssembly.Memory({initial:1,maximum:1}),run=new WebAssembly.Instance(module,{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer),w=Number(run.wp_workspace_words()),status=Number(run.wp_status_word()),
    dimension=Number(run.wp_dimension());
  assert.equal(wordPolynomialSemanticHash,p.semanticHash);
  assert.deepEqual(WebAssembly.Module.imports(module),[{module:"env",name:"memory",kind:"memory"}]);
  assert.equal(w,wordPolynomialWords.length);assert.equal(dimension,34);
  let seed=7;
  const random=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let trial=0;trial<48;trial++){
    const a=Array.from({length:trial%34+1},random),b=Array.from({length:trial*7%34+1},random),
      composed=composeWordPolynomialFunctions(a,b);
    words.fill(0,0,w);words.set(a);words.set(b,dimension);
    assert.equal(run.wp_compose(w,0),1);assert.equal(words[status],1);
    assert.deepEqual(Array.from(words.slice(0,dimension)),Array.from({length:dimension},(_,i)=>composed[i]??0));
    const points=[0,1,2,3,31,32,33,34,65535,2147483648,4294967295,...Array.from({length:16},random)];
    for(const x of points)assert.equal(referenceWordFunction(composed,x),referenceWordFunction(a,referenceWordFunction(b,x)));
    // Canonicalization must accept every integral polynomial's grid.
    words.fill(0,0,w);
    for(let i=0;i<dimension;i++)words[i]=Number(referenceWordFunction(a,i));
    assert.equal(run.wp_canonical(w,0),1);assert.equal(words[status],1);
    for(const x of points)assert.equal(referenceWordFunction(words.slice(0,dimension),x),referenceWordFunction(a,x));
  }
  // An arbitrary sample grid need not be an integer polynomial.
  // x=0,1,2 gives a nondivisible second difference; no result is published.
  words.fill(0,0,w);words[2]=1;
  const invalid=Array.from(words.slice(0,dimension));
  assert.equal(run.wp_canonical(w,0),1);assert.equal(words[status],0);
  assert.deepEqual(Array.from(words.slice(0,dimension)),invalid);
  assert.throws(()=>run.wp_canonical(w-1,0),WebAssembly.RuntimeError);
  const f=[0,1,1],data=Uint32Array.from({length:40001},random),before=data.slice();
  for(const n of [0n,1n,3n,31n,4294967295n,1n<<64n]){
    const transformed=applyWordPolynomialFunction(f,data,n);
    assert.equal(transformed.length,data.length);
    for(let i=0;i<data.length;i++){
      let expected=BigInt(data[i]);
      for(let j=0n;j<n&&j<32n;j++)expected=asWord(expected*expected);
      assert.equal(transformed[i],Number(expected));
    }
  }
  assert.deepEqual(data,before);
  assert.deepEqual(applyWordPolynomialFunction(f,[],4294967295n),new Uint32Array());
  // The same shared arena must not borrow caller-provided iterators.
  const reentrant={*[Symbol.iterator](){
    assert.equal(evaluateWordPolynomialFunction([1,1],2),3n);
    yield 0;yield 1;yield 1;
  }};
  assert.deepEqual(composeWordPolynomialFunctions(reentrant,[0,1]),[0,1,1]);
});

test("one GS portable word transform executes as interpreted GS, WebAssembly and isolated Linux",{skip:!linux},async()=>{
  const p=compileNative(readFileSync(new URL("../src/selfhost/word-polynomial.gs",import.meta.url),"utf8")),
    memory=new WebAssembly.Memory({initial:1,maximum:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(wordPolynomialHex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer),w=Number(run.wp_workspace_words()),status=Number(run.wp_status_word()),
    opts={kind:"u32",minimumRecords:w,entryDomains:{n:[0,4294967295]},resident:{capacityBytes:65536},memoryChecks:"admitted"},
    art=compileNativeLinuxExecutable(p,"wp_transform",{regionOptions:opts,isolate:true});
  assert.deepEqual(verifyNativeLinuxExecutable(p,"wp_transform",art.image,{regionOptions:opts,isolate:true}),art.manifest);
  const worker=openNativeResidentExecution(p,"wp_transform",art.image,{verification:{regionOptions:opts},timeout:10000});
  try{
    for(const f of [[0,1,1],[1,1,2],[4294967295,2,3]])for(const length of [0,1,33,65,1025])
      for(const n of [0,1,2,17,4294967295]){
        const s=Array.from({length:w+length},(_,i)=>i<f.length?f[i]:i<w?0:Math.imul(i+19,2654435761)>>>0);
        words.set(s);
        assert.equal(run.wp_transform(s.length,0,BigInt(n)),1);
        assert.equal(words[status],1);
        const q=await worker.run(input("u32",[s],[n]));
        assert.equal(q.status,0);
        assert.deepEqual(output("u32",q.stdout),Array.from(words.slice(0,s.length),BigInt));
        if(length<=33&&n<=2)assert.deepEqual(Array.from(words.slice(0,s.length),BigInt),
          runNativeProgram(p,"wp_transform",{s,n}));
        if(n<=17){
          for(let i=0;i<length;i++){
            let expected=BigInt(s[w+i]);for(let j=0;j<n;j++)expected=referenceWordFunction(f,expected);
            assert.equal(words[w+i],Number(expected));
          }
        }
      }
    const short=await worker.run(input("u32",[Array(w-1).fill(0)],[1]));
    assert.equal(short.status,3);assert.equal(short.stdout.length,0);
    await worker.close();
  }finally{await worker.abort();}
});

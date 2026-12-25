import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNativeSourceContext,verifyNativeSourceContextImage} from "../src/native-source-context-linux.mjs";
import {queryNativeSourceContext,packSourceContextRequest,decodeSourceContextResponse,
  decodeSourceContext,NativeSourceContextError,sourceContextLimit} from "../src/native-source-context.mjs";
import {selfhostModules,readSelfhostSource} from "../src/selfhost/modules.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
let directory,file,artifact;
before(()=>{
  if(!linux)return;
  directory=mkdtempSync(join(tmpdir(),"gs-native-context-"));
  artifact=compileNativeSourceContext();file=join(directory,"context");
  writeFileSync(file,artifact.image,{mode:0o700});
});
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
const nativeTest=(name,fn)=>test("native context ELF: "+name,{skip:!linux},fn);
function run(input){
  const result=spawnSync(file,[],{input,env:{PATH:""},cwd:directory,timeout:10000,maxBuffer:32*1024*1024});
  assert.equal(result.error,undefined,result.error?.message);
  assert.equal(result.signal,null);assert.equal(result.stderr.length,0);
  return result;
}
function query(source,name,options){
  const result=run(packSourceContextRequest(source,name,options));
  assert.equal(result.status,0);return decodeSourceContextResponse(source,name,result.stdout);
}
function reject(input,code){const result=run(input);assert.equal(result.status,code);assert.equal(result.stdout.length,0);}
const small="fn f()->int=1;";

nativeTest("source-owned kernels and envelope reproduce byte-for-byte and reject altered images",()=>{
  assert.equal(artifact.manifest.runtimeDependencies.length,0);
  assert.equal(verifyNativeSourceContextImage(artifact.image).verification,"exact-byte-reproduction");
  for(const at of [0,64,artifact.image.length-1]){
    const changed=Buffer.from(artifact.image);changed[at]^=1;
    assert.throws(()=>verifyNativeSourceContextImage(changed),/differs/);
  }
});

nativeTest("ELF has no dynamic loader, dynamic segment or writable-executable mapping",()=>{
  const image=artifact.image;
  assert.equal(image.toString("ascii",1,4),"ELF");assert.equal(image[4],2);
  const at=Number(image.readBigUInt64LE(32)),size=image.readUInt16LE(54),count=image.readUInt16LE(56);
  assert.ok(count>0);
  for(let i=0;i<count;i++){
    const row=at+i*size,type=image.readUInt32LE(row),flags=image.readUInt32LE(row+4);
    assert.notEqual(type,2,"PT_DYNAMIC");assert.notEqual(type,3,"PT_INTERP");
    assert.notEqual(flags&3,3,"writable executable segment");
  }
});

nativeTest("runs with an empty PATH and agrees exactly with the optional hosted adapter",()=>{
  const fixtures=[
    ["fn unused()->int=99; fn twice(x:int)->int=x+x; fn answer(x:int)->int=twice(x);","answer"],
    ["fn helper(x:int)->int=x+1; fn f(x:int)->int ensures result>=helper(x)=helper(x);","f"],
    ["fn step(s:int,i:int,x:int)->int=s+x; fn f(n:int,x:int)->int=iterate(step,n,0,x);","f"],
    ["fn bump(v:int,i:int)->int=v+1; fn f(xs:ints)->ints=map_ints(bump,xs);","f"],
    ['fn a(v:int)->int=v+1; fn b(v:int)->int=v-1; fn f(x:int)->int=match(variant(choice(a:int,b:int),"a",x),a(v):a(v),b(w):b(w));',"f"],
    ['// UTF-16 coordinates\nfn f()->text="текст 😀 中文"; fn unused()->int=0;',"f"],
    ["fn f(x:int)->int=g(x); fn g(x:int)->int=f(x);","f"],
    ["fn f(x:int)->int;","f"],
    ["fn unselected()->int=missing()+; fn f()->int=1;","f"]
  ];
  for(const [source,name] of fixtures)assert.deepEqual(query(source,name),queryNativeSourceContext(source,name));
});

nativeTest("all semantic errors emit only a versioned diagnostic header, never partial source",()=>{
  for(const [source,name,options,status] of [
    ["fn f()->int=missing();","f",{},7],
    ["fn f()->int=iterate(missing,2,0);","f",{},7],
    ["fn f()->int=iterate(1+2,2,0);","f",{},6],
    ["fn f()->int=1+;","f",{},6],
    ["fn f()->int=1; fn f()->int=2;","f",{},5],
    ['fn f()->text="oops;',"f",{},3],
    ["fn f()->int=1","f",{},4],
    [small,"g",{},2],
    [small,"f",{maxFunctions:0},8],
    ["fn a()->int=1; fn f()->int=a();","f",{maxFunctions:1},8],
    ["fn a()->int=1; fn f()->int=a();","f",{maxSourceUnits:20},8]
  ]){
    const result=run(packSourceContextRequest(source,name,options));assert.equal(result.status,0);
    assert.equal(result.stdout.length,128);assert.equal(result.stdout.readInt32LE(),status);
    assert.throws(()=>decodeSourceContextResponse(source,name,result.stdout),e=>e instanceof NativeSourceContextError&&e.status===status);
  }
});

nativeTest("every truncated request prefix is rejected without output",()=>{
  const request=packSourceContextRequest(small,"f");
  for(let n=0;n<request.length;n++)reject(request.subarray(0,n),2);
});

nativeTest("trailing bytes and invalid count domains are rejected before computation",()=>{
  const request=packSourceContextRequest(small,"f");
  for(const tail of [Buffer.from([0]),Buffer.alloc(4),request])reject(Buffer.concat([request,tail]),3);
  for(const [slot,value] of [[0,sourceContextLimit+1],[0,-1],[1,0],[1,small.length+1],[1,-1],
    [2,sourceContextLimit+1],[2,-1],[3,3*sourceContextLimit+3],[3,-1]]){
    const changed=Buffer.from(request);changed.writeBigInt64LE(BigInt(value),slot*8);reject(changed,3);
  }
});

nativeTest("source and root name transport enforce UTF-16 even in otherwise ignored comments",()=>{
  const source="// x\nfn f()->int=1;",request=packSourceContextRequest(source,"f");
  for(const value of [-1,65536,2147483647])for(const at of [32+3*4,32+source.length*4]){
    const changed=Buffer.from(request);changed.writeInt32LE(value,at);reject(changed,3);
  }
});

nativeTest("zero and exact budgets agree with the source-owned projector",()=>{
  const source="fn a()->int=1;fn f()->int=a();",expected=queryNativeSourceContext(source,"f");
  assert.deepEqual(query(source,"f",{maxFunctions:2,maxSourceUnits:expected.source.length}),expected);
  assert.throws(()=>query(source,"f",{maxSourceUnits:expected.source.length-1}),e=>e.status===8);
});

nativeTest("compact response decoder rejects altered spans, counts, payloads and framing",()=>{
  const response=run(packSourceContextRequest("fn a()->int=1;fn f()->int=a();","f")).stdout,
    source="fn a()->int=1;fn f()->int=a();";
  for(const length of [0,1,127,128,response.length-1])
    assert.throws(()=>decodeSourceContextResponse(source,"f",response.subarray(0,length)));
  assert.throws(()=>decodeSourceContextResponse(source,"f",Buffer.concat([response,Buffer.alloc(4)])));
  for(const [offset,value] of [[0,0],[4,1],[8,99],[12,99],[44,-1],[48,0],[52,0],
    [56,0],[64,0],[68,-1],[72,2147483647],[76,0],[80,0],[84,0],[88,1],[124,2],
    [128,99],[132,0],[136,-1],[140,0],[144,-1],[148,source.length+1],[156,99],[response.length-4,0]]){
    const changed=Buffer.from(response);changed.writeInt32LE(value,offset);
    assert.throws(()=>decodeSourceContextResponse(source,"f",changed),"offset "+offset);
  }
  const words=Array.from({length:response.length/4},(_,i)=>response.readInt32LE(4*i)),header=words.slice(0,32),rows=words.slice(32,48),text=words.slice(48);
  for(const value of [NaN,Infinity,-1,0.5]){
    const changed=[...header];changed[9]=value;
    assert.throws(()=>decodeSourceContext(source,"f",changed,rows,text));
  }
  const context=decodeSourceContextResponse(source,"f",response);
  assert.equal(context.closureAuthenticated,false);
  assert.equal(context.verification,"exact-source-spans-only");
});

nativeTest("large real compiler input stays inside one native process and selects exact source",()=>{
  const source=readSelfhostSource(selfhostModules.find(m=>m.source==="selfhost/source-link.gs"));
  for(const entry of ["sl_init","sl_expand_chunk"])
    assert.deepEqual(query(source,entry),queryNativeSourceContext(source,entry));
});

nativeTest("long cycles and chains terminate independently of JavaScript recursion limits",()=>{
  for(const cycle of [false,true]){
    const source=Array.from({length:700},(_,i)=>`fn f${i}()->int=${i?"f"+(i-1)+"()":cycle?"f699()":"1"};`).join("\n");
    const result=query(source,"f699");assert.equal(result.declarations.length,700);
    assert.equal(result.metrics.parsedClauses,700);
  }
});


nativeTest("direct CLI bridges native and hosted execution without mandatory MCP",()=>{
  const source="fn unused()->int=9; fn f()->int=1;",input=join(directory,"input.gs");
  writeFileSync(input,source);
  const cli=new URL("../scripts/native-source-context.mjs",import.meta.url).pathname;
  const invoke=args=>spawnSync(process.execPath,[cli,input,"f",...args],{timeout:10000});
  const hosted=invoke([]),native=invoke(["--native",file]);
  assert.equal(hosted.status,0);assert.equal(native.status,0);
  assert.deepEqual(JSON.parse(native.stdout),JSON.parse(hosted.stdout));
  const text=invoke(["--source","--native",file]);assert.equal(text.status,0);assert.equal(text.stdout.toString(),"fn f()->int=1;\n");
  const request=invoke(["--request"]);assert.equal(request.status,0);assert.deepEqual(request.stdout,packSourceContextRequest(source,"f"));
  const limited=invoke(["--max-functions","0"]);assert.equal(limited.status,1);assert.equal(limited.stdout.length,0);
  assert.equal(JSON.parse(limited.stderr).status,8);
  for(const args of [["--max-functions","-1"],["--max-source-units","NaN"],["--request","--source"],["--unknown"]]){
    const result=invoke(args);assert.equal(result.status,1);assert.equal(result.stdout.length,0);
  }
  writeFileSync(input,Buffer.from([0xff]));
  const malformed=invoke([]);assert.equal(malformed.status,1);assert.equal(malformed.stdout.length,0);
});

nativeTest("build command publishes a verified executable and never overwrites an existing build",()=>{
  const out=join(directory,"built"),cli=new URL("../scripts/build-native-source-context.mjs",import.meta.url).pathname;
  const first=spawnSync(process.execPath,[cli,out],{timeout:10000});
  assert.equal(first.status,0,first.stderr?.toString());
  assert.deepEqual(readFileSync(join(out,"gs-context")),artifact.image);
  const manifest=JSON.parse(readFileSync(join(out,"manifest.json"),"utf8"));
  assert.equal(manifest.reproduction,"exact-byte-reproduction");
  const second=spawnSync(process.execPath,[cli,out],{timeout:10000});
  assert.equal(second.status,1);assert.deepEqual(readFileSync(join(out,"gs-context")),artifact.image);
});

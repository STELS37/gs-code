import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,openSync,closeSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawn,spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {linuxFrontendPlan,nativeFrontendProgram} from "../src/native-machine-linux-frontend-plan.mjs";
import {checkLinuxFrontendImage} from "../src/native-machine-linux-frontend-verify.mjs";
import {compileNativeLinuxFrontend} from "../src/native-machine-linux-frontend.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {nativeSourceCommandModule,readSelfhostSource,selfhostModules} from "../src/selfhost/modules.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const image=readFileSync(new URL("../src/generated/gs-native-linux.elf",import.meta.url));
const receipt=JSON.parse(readFileSync(new URL("../src/generated/gs-native-linux.json",import.meta.url),"utf8"));
const root=fileURLToPath(new URL("../",import.meta.url));
let plan;
const getPlan=()=>plan??=linuxFrontendPlan(nativeFrontendProgram("compiler-command"),{mode:"compiler-command"});
function temp(fn){
  const dir=mkdtempSync(join(tmpdir(),"gs-source-command-"));
  const file=join(dir,"gs-native");writeFileSync(file,image,{mode:0o700});
  const clean=()=>rmSync(dir,{recursive:true,force:true});
  try{const value=fn(dir,file);if(value?.then)return value.finally(clean);clean();return value;}
  catch(error){clean();throw error;}
}
function run(file,args,input){return spawnSync(file,args,{input,env:{PATH:""},timeout:15000,maxBuffer:4*1024*1024});}
function good(r){assert.equal(r.error,undefined);assert.equal(r.signal,null);assert.equal(r.status,0,r.stderr?.toString());assert.equal(r.stderr.length,0);return r.stdout;}
function reject(r,status){assert.equal(r.error,undefined);assert.equal(r.signal,null);assert.equal(r.status,status,r.stderr?.toString());assert.equal(r.stdout.length,0);assert.ok(r.stderr.length>0);}
function framed(source,ordinal){
  const data=Buffer.from(source),header=Buffer.alloc(32);header.writeBigUInt64LE(BigInt(data.length));
  header.writeBigUInt64LE(BigInt(ordinal),8);header.writeBigInt64LE(-1n,16);header.writeBigUInt64LE(3n,24);
  return Buffer.concat([header,data]);
}

test("native command seed reproduces its GS closure and independently decoded file protocol",{skip:!linux},()=>{
  assert.equal(createHash("sha256").update(readSelfhostSource(nativeSourceCommandModule)).digest("hex"),receipt.sourceHash);
  assert.deepEqual(checkLinuxFrontendImage(getPlan(),image),receipt.manifest);
  assert.deepEqual(compileNativeLinuxFrontend(undefined,{mode:"compiler-command"}).image,image);
  assert.equal(receipt.manifest.runtime.interpreter,false);
  assert.equal(receipt.manifest.runtime.dynamicLinker,false);
  assert.equal(receipt.manifest.runtime.libc,false);
  assert.equal(receipt.manifest.runtime.hostSourcePackaging,false);
  assert.equal(receipt.manifest.runtime.processes,1);
  assert.equal(receipt.manifest.runtime.arenaMappings,2);
});

test("plain files and stdin compile by exact entry name without a host runtime",{skip:!linux},()=>temp((dir,file)=>{
  const cases=[
    {source:"fn answer()->int=42; fn other()->int=7;",name:"answer",ordinal:0,samples:[{}]},
    {source:"fn answer()->int=42; fn other()->int=7;",name:"other",ordinal:1,samples:[{}]},
    {source:"fn id(x:int)->int=x; fn wrapper(x:int)->int=id(x);",name:"wrapper",ordinal:1,samples:[{x:-(1n<<63n)},{x:0n},{x:(1n<<63n)-1n}]},
    {source:"fn clamp(x:int)->int=x<0?0:x;",name:"clamp",ordinal:0,samples:[{x:-(1n<<63n)},{x:7n}]},
    {source:'fn answer()->int=text_len("\u041f\u0440\u0438\u0432\u0435\u0442 \ud83c\udf0d");',name:"answer",ordinal:0,samples:[{}]},
    {source:"fn a()->int=3; fn aa()->int=9; fn aaa()->int=27;",name:"aa",ordinal:1,samples:[{}]},
    {source:"// Named entry is not a textual search: fn wrong()\nfn selected()->int=11;",name:"selected",ordinal:0,samples:[{}]}
  ];
  const framedCompiler=fileURLToPath(new URL("../src/generated/native-source-compiler-linux.elf",import.meta.url));
  for(const [i,c] of cases.entries()){
    const sourcePath=join(dir,"source ; $() "+i+".gs");writeFileSync(sourcePath,c.source);
    const fromFile=good(run(file,[sourcePath,c.name])),fromInput=good(run(file,["-",c.name],c.source));
    assert.deepEqual(fromFile,fromInput);
    assert.deepEqual(fromFile,good(run(framedCompiler,[],framed(c.source,c.ordinal))));
    if(c.ordinal===0)assert.deepEqual(fromInput,good(run(file,["-"],c.source)));
    const program=compileNative(c.source);verifyNativeLinuxExecutable(program,c.name,fromFile);
    const executable=join(dir,"result");writeFileSync(executable,fromFile,{mode:0o700});
    for(const args of c.samples){
      const input=Buffer.alloc(8*Object.keys(args).length);Object.values(args).forEach((x,j)=>input.writeBigInt64LE(x,8*j));
      assert.equal(good(run(executable,[],input)).readBigInt64LE(),runNativeProgram(program,c.name,args));
    }
  }
}));

test("native source ingress reports failures on stderr without partial executable output",{skip:!linux},()=>temp((dir,file)=>{
  // Invalid argv exits before reading stdin. Do not race a writer against
  // that intentional early close; the native exit and diagnostic are the result.
  for(const args of [[],["-","answer","extra"]])reject(run(file,args),64);
  reject(run(file,[join(dir,"absent.gs")]),2);reject(run(file,[dir]),2);
  for(const input of ["","fn broken",Buffer.from([0xff]),Buffer.from([0xe2,0x82]),"fn answer()->int=unknown;",
    "fn answer()->int=1; fn answer()->int=2;","fn answer(x:bool)->int=x?1:0;","fn answer(x:int)->int requires x>0 = x;"])
    reject(run(file,["-"],input),3);
  for(const name of ["missing","ans","answer_suffix","","a".repeat(100)])reject(run(file,["-",name],"fn answer()->int=42;"),3);
  reject(run(file,["-"],Buffer.alloc(receipt.manifest.input.maximumUnits+1,32)),3);
}));

test("stdin transport consumes partial asynchronous writes through EOF",{skip:!linux},()=>temp(async(dir,file)=>{
  const source=Buffer.from('fn unused()->int=1; fn answer()->int=text_len("\u4e2d\u6587 \ud83c\udf0d");');
  const expected=good(run(file,["-","answer"],source));
  const child=spawn(file,["-","answer"],{env:{PATH:""},stdio:["pipe","pipe","pipe"]});
  const out=[],err=[];child.stdout.on("data",b=>out.push(b));child.stderr.on("data",b=>err.push(b));
  child.stdin.on("error",()=>{});
  const completion=new Promise((resolve,reject)=>{
    child.once("error",reject);child.once("close",(code,signal)=>resolve({code,signal}));
  });
  const timer=setTimeout(()=>child.kill("SIGKILL"),15000);
  try{
    for(let i=0;i<source.length;i+=3){child.stdin.write(source.subarray(i,i+3));await new Promise(r=>setTimeout(r,1));}
    child.stdin.end();const r=await completion;assert.equal(r.code,0,Buffer.concat(err).toString());assert.equal(r.signal,null);
    assert.deepEqual(Buffer.concat(out),expected);assert.equal(Buffer.concat(err).length,0);
  }finally{clearTimeout(timer);if(child.exitCode===null)child.kill();}
}));

test("the native command compiles a function from its own GS dependency closure",{skip:!linux},()=>temp((dir,file)=>{
  const source=readSelfhostSource(nativeSourceCommandModule);
  const path=join(dir,"compiler.gs");writeFileSync(path,source);
  const output=good(run(file,[path,"frontend_grammar_words"]));
  const program=compileNative(source);verifyNativeLinuxExecutable(program,"frontend_grammar_words",output);
  const result=join(dir,"grammar");writeFileSync(result,output,{mode:0o700});
  assert.equal(good(run(result,[],Buffer.alloc(0))).readBigInt64LE(),runNativeProgram(program,"frontend_grammar_words",{}));
}));

test("independent decoder rejects altered argv, file syscall, copy and diagnostic bytes",{skip:!linux},()=>{
  const p=getPlan(),limit=receipt.manifest.kernel.offset;
  const patterns=[Buffer.from([0x48,0x83,0xf8,2]),Buffer.from([0xb8,1,1,0,0,0x0f,5]),
    Buffer.from([0x31,0xc0,0x0f,5]),Buffer.from([0xb8,11,0,0,0]),Buffer.from([0xfc,0xf3,0xa4])];
  for(const pattern of patterns){
    const at=image.subarray(176,limit).indexOf(pattern)+176;assert.ok(at>=176);
    const changed=Buffer.from(image);changed[at]^=1;
    assert.throws(()=>checkLinuxFrontendImage(p,changed),/GS Linux frontend image/);
  }
  const changed=Buffer.from(image);changed[changed.length-1]^=1;
  assert.throws(()=>checkLinuxFrontendImage(p,changed),/diagnostic payload/);
});

test("native help is exact, separate from compilation and safe for short path spellings",{skip:!linux},()=>temp((dir,file)=>{
  assert.equal(good(run(file,["--help"])).toString(),"Usage: gs-native <source.gs|-> [entry]\n");
  for(const name of ["","--h","--help-extra"]){
    const r=spawnSync(file,[name],{cwd:dir,env:{PATH:""},timeout:15000});reject(r,2);
  }
  const path=join(dir,"--help");writeFileSync(path,"fn answer()->int=42;");
  assert.deepEqual(good(run(file,[path,"answer"])),good(run(file,["-","answer"],"fn answer()->int=42;")));
}));

test("native command preserves I/O failure status and owns a file even when open returns descriptor zero",{skip:!linux},()=>temp((dir,file)=>{
  const source=join(dir,"input.gs");writeFileSync(source,"fn answer()->int=42;");
  const expected=good(run(file,[source,"answer"]));
  const zero=spawnSync("/bin/sh",["-c",'exec 0<&-; exec "$@"',"gs-test",file,source,"answer"],
    {env:{PATH:""},timeout:15000});
  assert.deepEqual(good(zero),expected);
  const full=openSync("/dev/full","w");
  try{
    for(const args of [[source,"answer"],["--help"]]){
      const r=spawnSync(file,args,{stdio:["ignore",full,"pipe"],env:{PATH:""},timeout:15000});
      assert.equal(r.error,undefined);assert.equal(r.signal,null);assert.equal(r.status,2);
      assert.match(r.stderr.toString(),/input\/output failed/);
    }
    const r=spawnSync(file,[join(dir,"absent.gs")],{stdio:["ignore","pipe",full],env:{PATH:""},timeout:15000});
    assert.equal(r.error,undefined);assert.equal(r.signal,null);assert.equal(r.status,2);assert.equal(r.stdout.length,0);
  }finally{closeSync(full);}
}));

test("parallel native compiler invocations keep deterministic output without shared files",{skip:!linux},()=>temp(async(dir,file)=>{
  const source="fn answer()->int=42; fn second()->int=7;";
  const expected=[good(run(file,["-","answer"],source)),good(run(file,["-","second"],source))];
  const before=readdirSync(dir).sort();
  const jobs=Array.from({length:12},(_,i)=>new Promise((resolve,reject)=>{
    const child=spawn(file,["-",i%2?"second":"answer"],{cwd:dir,env:{PATH:""},stdio:["pipe","pipe","pipe"]});
    const out=[],err=[];child.stdout.on("data",b=>out.push(b));child.stderr.on("data",b=>err.push(b));
    const timer=setTimeout(()=>child.kill("SIGKILL"),15000);
    child.once("error",error=>{clearTimeout(timer);reject(error);});
    child.stdin.on("error",reject);
    child.once("close",(code,signal)=>{
      clearTimeout(timer);
      try{assert.equal(code,0,Buffer.concat(err).toString());assert.equal(signal,null);
        assert.equal(Buffer.concat(err).length,0);assert.deepEqual(Buffer.concat(out),expected[i%2]);resolve();}
      catch(error){reject(error);}
    });
    child.stdin.end(source);
  }));
  const results=await Promise.allSettled(jobs);for(const result of results)if(result.status==="rejected")throw result.reason;
  assert.deepEqual(readdirSync(dir).sort(),before);
}));

test("existing CLI discovers and independently checks the command artifact",{skip:!linux},()=>{
  const result=spawnSync(process.execPath,["src/cli.mjs","native-linux-frontend-check","src/generated/gs-native-linux.elf","--command"],
    {cwd:root,encoding:"utf8",timeout:20000,maxBuffer:4*1024*1024});
  assert.equal(result.status,0,result.stderr);const r=JSON.parse(result.stdout);
  assert.equal(r.options.mode,"compiler-command");assert.equal(r.imageHash,receipt.manifest.imageHash);
});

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
import {wireModule,wireExecutableTargets} from "../src/stdlib/wire-targets.mjs";

const source=readSelfhostSource(wireModule),program=compileNative(source);
const linux=process.platform==="linux"&&process.arch==="x64";
const regionOptions=wireExecutableTargets.find(t=>t.linuxEntry==="wire_transform").linuxOptions;
function packed(input){
  const bytes=Buffer.from(input),padded=Buffer.alloc(Math.ceil(bytes.length/4)*4);bytes.copy(padded);
  return Array.from({length:padded.length/4},(_,i)=>padded.readUInt32LE(4*i));
}
function unpack(words){
  const out=Buffer.alloc(4*words.length);words.forEach((v,i)=>out.writeUInt32LE(Number(v),4*i));return out;
}
function model(input,operation,mode=0,{capacity=8+Math.ceil(input.length*3/4)+4,n=input.length,fill=0}={}){
  const result=runNativeProgram(program,"wire_transform",{s:Array(capacity).fill(BigInt(fill)),
    input:packed(input).map(BigInt),n:BigInt(n),operation:BigInt(operation),mode:BigInt(mode)});
  const status=Number(result[0]),count=Number(result[2]??0),bytes=unpack(result);
  return {status,count,output:status===1?bytes.subarray(32,32+count):Buffer.alloc(0),words:result};
}
function expectedBase64(input,mode){
  let text=Buffer.from(input).toString("base64");
  if(mode&1)text=text.replaceAll("+","-").replaceAll("/","_");
  if(mode&2)text=text.replace(/=+$/,"");return Buffer.from(text);
}
function percent(input,form){
  return Buffer.from([...input].map(c=>{
    const alnum=c>=48&&c<=57||c>=65&&c<=90||c>=97&&c<=122;
    if(alnum||[45,46,95,form?42:126].includes(c))return String.fromCharCode(c);
    if(form&&c===32)return "+";return "%"+c.toString(16).toUpperCase().padStart(2,"0");
  }).join(""));
}
function check(input,operation,mode,expected,options){
  const r=model(input,operation,mode,options);
  assert.equal(r.status,1,`${operation}/${mode}: ${Buffer.from(input).toString("hex")}`);
  assert.equal(r.count,expected.length);assert.deepEqual(r.output,expected);return r;
}
const vectors=[["",""],["f","Zg=="],["fo","Zm8="],["foo","Zm9v"],["foob","Zm9vYg=="],["fooba","Zm9vYmE="],["foobar","Zm9vYmFy"]];
test("GS byte encodings reproduce RFC 4648 vectors and explicit alphabets/padding",()=>{
  for(const [plain,encoded] of vectors){
    const input=Buffer.from(plain);
    check(input,0,0,Buffer.from(encoded));check(Buffer.from(encoded),1,0,input);
    for(let mode=0;mode<4;mode++){
      const value=expectedBase64(input,mode);check(input,0,mode,value);check(value,1,mode,input);
    }
    for(let mode=0;mode<2;mode++){
      const value=Buffer.from(mode?input.toString("hex"):input.toString("hex").toUpperCase());
      check(input,4,mode,value);check(value,5,0,input);
    }
  }
  for(let b=0;b<256;b++){
    const data=Buffer.from([b]);
    for(const mode of [0,3]){const value=expectedBase64(data,mode);check(data,0,mode,value);check(value,1,mode,data);}
  }
});
test("GS wire codecs agree with independent binary oracles over deterministic data",()=>{
  let state=0x47534344;
  const next=()=>state=(Math.imul(state,1664525)+1013904223)>>>0;
  for(let length=0;length<=96;length++){
    const data=Buffer.from(Array.from({length},()=>next()>>>24));
    for(let mode=0;mode<4;mode++){
      const value=expectedBase64(data,mode);check(data,0,mode,value);check(value,1,mode,data);
    }
    for(let mode=0;mode<2;mode++){
      const value=percent(data,mode);check(data,2,mode,value);check(value,3,mode,data);
    }
    check(Buffer.from(data.toString("hex")),5,0,data);
  }
});
test("GS percent encoding separates URI bytes, form spaces, plus signs and Unicode",()=>{
  const all=Buffer.from(Array.from({length:256},(_,i)=>i));
  for(let mode=0;mode<2;mode++){const value=percent(all,mode);check(all,2,mode,value);check(value,3,mode,all);}
  for(const text of ["a+b c~*", "\0/?:#&=", "\u0420\u0443\u0441\u0441\u043a\u0438\u0439 \u4e2d\u6587 \ud83c\udf0d"]){
    const encoded=new URLSearchParams({value:text}).toString().slice(6),input=Buffer.from(text);
    check(input,2,1,Buffer.from(encoded));check(Buffer.from(encoded),3,1,input);
  }
  check(Buffer.from("a+b%2Bc%20d"),3,0,Buffer.from("a+b+c d"));
  check(Buffer.from("a+b%2bc%20d"),3,1,Buffer.from("a b+c d"));
  check(Buffer.from("%252F"),3,0,Buffer.from("%2F"));
  for(const invalid of ["%","%0","%GG","a%4z","%%20","%0/","a%00%"])
    assert.equal(model(Buffer.from(invalid),3).status,2,invalid);
});
test("GS canonical base64 rejects invalid padding, unused bits, mixed alphabets and nonalphabet bytes",()=>{
  const cases=[
    ["A",0],["AA",0],["AAA",0],["=AAA",0],["A===",0],["AA=A",0],["AA===",0],
    ["AAAA=",0],["Zg=",0],["Zg===",0],["Zg==A",0],["Zg==\n",0],["Z g==",0],
    ["Zh==",0],["Zm9=",0],["Zh",2],["Zm9",2],["Zg==",2],["Zg==",3],
    ["AA-_",0],["AA+/",1],["A",3],["\u00ffAAA",0],["AA\0A",0]
  ];
  for(const [value,mode] of cases){const r=model(Buffer.from(value,"latin1"),1,mode);assert.equal(r.status,2,value);assert.equal(r.count,0,value);}
  for(const value of ["0","xyz","00 11","0x00","fF\n"]){const r=model(Buffer.from(value),5);assert.equal(r.status,2,value);assert.equal(r.count,0);}
  check(Buffer.from("aAbBcCdDeEfF"),5,0,Buffer.from("aabbccddeeff","hex"));
});
test("GS wire capacity failures publish no prefix and packed writes preserve neighboring bytes",()=>{
  for(const [data,op,mode] of [["foobar",0,0],["Zm9vYmFy",1,0],["::::",2,0],["abcdefgh",3,0],["abc",4,0],["6162636465",5,0]]){
    const r=model(Buffer.from(data),op,mode,{capacity:9});assert.equal(r.status,3,`${op}`);assert.equal(r.count,0);
  }
  for(let len=0;len<=9;len++){
    const data=Buffer.alloc(len,65),r=check(data,3,0,data,{capacity:12,fill:0xa5a5a5a5});
    assert.equal(unpack(r.words).subarray(32+len).every(v=>v===0xa5),true);
  }
  for(const capacity of [0,1,2,7]){
    const r=runNativeProgram(program,"wire_transform",{s:Array(capacity).fill(0n),input:[65n],n:1n,operation:0n,mode:0n});
    assert.equal(r.length,capacity);if(capacity)assert.equal(r[0],3n);
  }
  for(const [operation,mode,n] of [[0,4,0],[2,2,0],[5,1,0],[6,0,0],[0,0,5],[0,0,-1]]){
    const r=model(Buffer.from([65]),operation,mode,{n});assert.equal(r.status,4);assert.equal(r.count,0);
  }
});
function frame(input,operation,mode=0,capacity=8+Math.ceil(input.length*3/4)+4,n=input.length){
  const words=packed(input),buffer=Buffer.alloc(40+4*words.length);
  [capacity,words.length,n,operation,mode].forEach((v,i)=>buffer.writeBigUInt64LE(BigInt(v),8*i));
  words.forEach((v,i)=>buffer.writeUInt32LE(v,40+4*i));return buffer;
}
function temporary(fn){const dir=mkdtempSync(join(tmpdir(),"gs-wire-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
test("one freestanding GS ELF executes every wire codec without a host runtime",{skip:!linux},()=>temporary(dir=>{
  const artifact=compileNativeLinuxExecutable(program,"wire_transform",{regionOptions,isolate:true});
  assert.deepEqual(verifyNativeLinuxExecutable(program,"wire_transform",artifact.image,{regionOptions,isolate:true}),artifact.manifest);
  for(const key of ["interpreter","dynamicLinker","libc"])assert.equal(artifact.manifest.runtime[key],false);
  const file=join(dir,"wire");writeFileSync(file,artifact.image,{mode:0o700});
  const launch=input=>spawnSync(file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:2*1024*1024});
  let observations=0;
  for(const length of [0,1,2,3,4,5,7,8,15,16,31,32,63,64,127,128,255,256,4096]){
    const data=Buffer.from(Array.from({length},(_,i)=>(i*79+length*11)%256));
    for(let mode=0;mode<4;mode++){
      const encoded=expectedBase64(data,mode);
      for(const [input,op,expected] of [[data,0,encoded],[encoded,1,data]]){
        const r=launch(frame(input,op,mode));assert.equal(r.status,0,r.stderr?.toString());assert.deepEqual(r.stdout,expected);observations++;
      }
    }
    for(let mode=0;mode<2;mode++){
      const encoded=percent(data,mode);
      for(const [input,op,expected] of [[data,2,encoded],[encoded,3,data]]){
        const r=launch(frame(input,op,mode));assert.equal(r.status,0);assert.deepEqual(r.stdout,expected);observations++;
      }
    }
    const hex=Buffer.from(data.toString("hex"));
    for(const [input,op,mode,expected] of [[data,4,1,hex],[hex,5,0,data]]){
      const r=launch(frame(input,op,mode));assert.equal(r.status,0);assert.deepEqual(r.stdout,expected);observations++;
    }
  }
  for(const [input,op,mode,capacity] of [["Zh==",1,0,16],["AA-_",1,0,16],["%xx",3,0,16],["0",5,0,16],["abc",0,0,8]]){
    const r=launch(frame(Buffer.from(input),op,mode,capacity));assert.equal(r.status,3);assert.equal(r.stdout.length,0);observations++;
  }
  for(const input of [Buffer.alloc(0),frame(Buffer.from("f"),0).subarray(0,-1)]){
    const r=launch(input);assert.equal(r.status,2);assert.equal(r.stdout.length,0);
  }
  const corrupted=Buffer.from(artifact.image);corrupted[artifact.image.length-1]^=1;
  assert.throws(()=>verifyNativeLinuxExecutable(program,"wire_transform",corrupted,{regionOptions,isolate:true}));
  console.log("freestanding wire observations",observations,"ELF bytes",artifact.image.length);
}));
test("wire public contracts preserve the caller-owned region extent",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{
    const proof=await verifier.checkProgram(program),declared=program.functions.filter(f=>f.ensures.length);
    for(const f of declared)assert.equal(proof.functions.find(p=>p.name===f.name)?.status,"proven",f.name);
    assert.equal(declared.length,8);
  }finally{await verifier.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {pbkdf2Sync} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";

const source=["../src/selfhost/sha256.gs","../src/stdlib/pbkdf2.gs"].map(f=>readFileSync(new URL(f,import.meta.url),"utf8")).join("\n");
const program=compileNative(source),linux=process.platform==="linux"&&process.arch==="x64";
const domains={passwordBytes:[0,4294967295],saltBytes:[0,4294967227],iterations:[1,4294967295],length:[1,4294967295]};
function packed(value,fill=0){const b=Buffer.from(value),out=Buffer.alloc(Math.ceil(b.length/4)*4,fill);b.copy(out);return out;}
function words(value){const b=packed(value);return Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(4*i)));}
function bytes(value){const out=Buffer.alloc(value.length*4);value.forEach((w,i)=>out.writeUInt32LE(Number(w),4*i));return out;}
const capacity=(p,s,n)=>224+Math.ceil(n/4)+Math.ceil(p/4)+Math.ceil(s/4)+1;
const pattern=n=>Buffer.from(Array.from({length:n},(_,i)=>(i*137+n*31+19)&255));
function model(password,salt,iterations,length,overrides={}){
  return runNativeProgram(program,"pbkdf2_sha256",{s:Array(capacity(password.length,salt.length,length)).fill(0xa5a5a5a5n),
    password:words(password),passwordBytes:BigInt(password.length),salt:words(salt),saltBytes:BigInt(salt.length),
    iterations:BigInt(iterations),length:BigInt(length),...overrides});
}
function temporary(fn){const dir=mkdtempSync(join(tmpdir(),"gs-pbkdf2-"));try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}}
function frame(password,salt,iterations,length,extra={}){
  const p=packed(password,0xa5),s=packed(salt,0xa5),header=Buffer.alloc(56);
  const values=[extra.capacity??capacity(password.length,salt.length,length),p.length/4,s.length/4,
    extra.passwordBytes??password.length,extra.saltBytes??salt.length,iterations,length];
  values.forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*i));return Buffer.concat([header,p,s]);
}
function build(dir,cryptoAcceleration="auto",full=false){
  const regionOptions={kind:"u32",zeroOwned:true,entryDomains:domains,cryptoAcceleration,
    ...(!full?{outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}:{})};
  const options={regionOptions,isolate:true},artifact=compileNativeLinuxExecutable(program,"pbkdf2_sha256",options);
  assert.deepEqual(verifyNativeLinuxExecutable(program,"pbkdf2_sha256",artifact.image,options),artifact.manifest);
  const file=join(dir,cryptoAcceleration+(full?"-full":""));writeFileSync(file,artifact.image,{mode:0o700});
  return {...artifact,run:input=>spawnSync(file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:16*1024*1024})};
}
test("GS PBKDF2 mathematical model matches independent known answers and clears temporary secrets",()=>{
  const p=Buffer.from("password"),s=Buffer.from("salt");
  for(const [iterations,expected] of [[1,"120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b"],
    [2,"ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43"]]){
    const r=model(p,s,iterations,32),out=bytes(r);
    assert.deepEqual(r.slice(0,3),[1n,896n,32n]);assert.equal(out.subarray(896,928).toString("hex"),expected);
    assert.ok(r.slice(3,224).every(w=>w===0n));assert.ok(r.slice(232).every(w=>w===0n));
  }
  for(const [p,s,n] of [[Buffer.alloc(0),Buffer.alloc(0),1],[pattern(65),pattern(57),33],[pattern(131),pattern(60),65]]){
    const r=model(p,s,2,n),out=bytes(r);assert.deepEqual(out.subarray(896,896+n),pbkdf2Sync(p,s,2,n,"sha256"));
    assert.ok(out.subarray(896+n).every(v=>v===0));
  }
});
test("GS PBKDF2 rejects invalid geometry and erases dirty output without partial publication",()=>{
  const p=Buffer.from("pass"),s=Buffer.from("salt");
  for(const override of [{passwordBytes:-1n},{passwordBytes:5n},{saltBytes:5n},{saltBytes:-1n},
    {iterations:0n},{iterations:4294967296n},{length:0n},{length:-1n},{length:4294967296n}]){
    const r=model(p,s,1,32,override);assert.equal(r[0],2n);assert.ok(r.slice(1).every(w=>w===0n));
  }
  for(const n of [0,1,2,223,capacity(4,4,32)-1]){
    const r=model(p,s,1,32,{s:Array(n).fill(0xa5a5a5a5n)});assert.equal(r.length,n);
    if(n)assert.equal(r[0],3n);assert.ok(r.slice(1).every(w=>w===0n));
  }
});
test("freestanding GS PBKDF2 matches OpenSSL over padding boundaries, multi-block output and binary passwords",{skip:!linux},()=>temporary(dir=>{
  const native=build(dir);let cases=0;
  for(const key of [0,1,31,32,63,64,65,127,128,131,257]){
    for(const salt of [0,1,3,4,51,52,55,56,59,60,63,64,65,127,257]){
      const p=pattern(key),s=pattern(salt),iterations=1+(key+salt)%7,length=[1,7,31,32,33,63,64,65,97][(key+salt)%9];
      const r=native.run(frame(p,s,iterations,length));assert.equal(r.status,0,r.error?.message??r.stderr.toString());
      assert.deepEqual(r.stdout,pbkdf2Sync(p,s,iterations,length,"sha256"),`${key}/${salt}/${iterations}/${length}`);cases++;
    }
  }
  for(const [p,s,iterations,length] of [[Buffer.from("pencil"),Buffer.from("W22ZaJ0SNY7soEsUEjb6gQ==","base64"),4096,32],
    [Buffer.from("pass\0word"),Buffer.from("sa\0lt"),4096,40],[pattern(4097),pattern(8193),3,8193]]){
    const r=native.run(frame(p,s,iterations,length));assert.equal(r.status,0);assert.deepEqual(r.stdout,pbkdf2Sync(p,s,iterations,length,"sha256"));cases++;
  }
  for(const key of ["interpreter","dynamicLinker","libc"])assert.equal(native.manifest.runtime[key],false);
  console.log("PBKDF2 independent native cases",cases,"ELF bytes",native.image.length);
}));
test("portable scalar and accelerated GS PBKDF2 kernels agree and retain no intermediate key material",{skip:!linux},()=>temporary(dir=>{
  const scalar=build(dir,"scalar"),full=build(dir,"auto",true),p=pattern(129),s=pattern(57),input=frame(p,s,17,65);
  const r=scalar.run(input);assert.equal(r.status,0);assert.deepEqual(r.stdout,pbkdf2Sync(p,s,17,65,"sha256"));
  const all=full.run(input);assert.equal(all.status,0);assert.equal(all.stdout.readUInt32LE(),1);
  assert.deepEqual(all.stdout.subarray(896,961),r.stdout);
  assert.ok(all.stdout.subarray(12,896).every(v=>v===0));assert.ok(all.stdout.subarray(961).every(v=>v===0));
  assert.equal(scalar.manifest.kernel.machine.internalProjections,undefined);
}));
test("native PBKDF2 wire admission rejects truncated frames, invalid sizes and insufficient capacity",{skip:!linux},()=>temporary(dir=>{
  const native=build(dir),p=Buffer.from("p"),s=Buffer.from("s"),good=frame(p,s,1,32);
  for(const data of [Buffer.alloc(0),good.subarray(0,55),good.subarray(0,-1)]){
    const r=native.run(data);assert.equal(r.status,2);assert.equal(r.stdout.length,0);
  }
  for(const data of [frame(p,s,1,32,{capacity:3}),frame(p,s,1,32,{passwordBytes:8}),frame(p,s,0,32),frame(p,s,1,0)]){
    const r=native.run(data);assert.equal(r.status,3);assert.equal(r.stdout.length,0);
  }
}));
test("PBKDF2 public state extent contracts are proved by the GS verifier",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});
  try{const r=await verifier.checkProgram(program);for(const name of ["pbkdf2_header","pbkdf2_fail","pbkdf2_sha256"])
    assert.equal(r.functions.find(f=>f.name===name)?.status,"proven",name);
  }finally{await verifier.close();}
});

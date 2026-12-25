import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash,createHmac,hkdfSync} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {emitNativePythonScalarModule} from "../src/native-python-codegen.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {exportNativeProgramGraph,importNativeProgramGraph} from "../src/native-program-codec.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {readSelfhostSource} from "../src/selfhost/modules.mjs";
import {kernelHex,initialWords} from "../scripts/legacy-archive/generated/native-sha256.mjs";
import {createNativeSha256,nativeSha256,createNativeHmacSha256,nativeHmacSha256,nativeHkdfSha256,nativeSha256SemanticHash} from "../src/native-deployment.mjs";
import {openNativeBinaryStore} from "../src/native-deployment.mjs";
const native=process.platform==="linux"&&process.arch==="x64";
const source=readFileSync(new URL("../src/selfhost/sha256.gs",import.meta.url),"utf8");
const sha=data=>createHash("sha256").update(data).digest(),hmac=(key,data)=>createHmac("sha256",key).update(data).digest();
const pattern=n=>Buffer.from(Array.from({length:n},(_,i)=>(i*131+(i>>>3)*17+91)&255));
const layout={fields:[{base:0,stride:4,offset:0,kind:"u32"}]};
const words=["u32","u32_and","u32_or","u32_xor","u32_shl","u32_shr","u32_rotl","u32_rotr","u32_add","u32_sub","u32_mul","u32_mul_hi"];
const wordSource=words.map((op,i)=>"fn w"+i+"(a:int"+(i?",b:int":"")+")->int="+op+"(a"+(i?",b":"")+");").join("\n");
function independentWord(i,a,b){
  const x=Number(BigInt.asUintN(32,a)),y=Number(BigInt.asUintN(32,b)),n=y&31;
  return BigInt(([()=>x,()=>x&y,()=>x|y,()=>x^y,()=>x<<n,()=>x>>>n,()=>x<<n|x>>>(32-n),()=>x>>>n|x<<(32-n),()=>x+y,()=>x-y,()=>Math.imul(x,y),()=>Number((BigInt(x)*BigInt(y))>>32n)][i])()>>>0);
}
test("GS word primitives are total, canonical and equivalent across mathematical and physical projections",async()=>{
  const p=compileNative(wordSource),q=importNativeProgramGraph(exportNativeProgramGraph(p));
  assert.equal(q.semanticHash,p.semanticHash);
  const js=await import("data:text/javascript;base64,"+Buffer.from(emitNativeModule(p)).toString("base64"));
  const entries=words.map((_,i)=>"w"+i),memory=new WebAssembly.Memory({initial:1});
  for(const specialize of [true,false]){
    const code=compileNativeRecordBuffer(p,{...layout,entries,specialize}),
      run=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports;
    for(let i=0;i<words.length;i++){
      for(const a of [-9007199254740991n,-4294967297n,-1n,0n,1n,2147483648n,4294967295n,4294967296n,9007199254740991n]){
        for(const b of [-65n,-32n,-1n,0n,1n,13n,31n,32n,65n,9007199254740991n]){
          const args=i?{a,b}:{a},values=i?[a,b]:[a],expected=independentWord(i,a,b);
          assert.equal(runNativeProgram(q,"w"+i,args),expected);
          assert.equal(js.nativeFunctions["w"+i](...values),expected);
          assert.equal(run["w"+i](0,...values),expected);
        }
      }
    }
  }
  const large=(1n<<200n)+4294967295n;
  assert.equal(runNativeProgram(p,"w7",{a:large,b:-1n}),4294967295n);
  assert.throws(()=>compileNative("fn f(a:bool)->int=u32(a);"),/incompatible operands/);
  assert.throws(()=>compileNative("fn f(a:int)->int=u32_xor(a);"),/incompatible operands/);
  const python=spawnSync("python3",["-c",emitNativePythonScalarModule(p)+"\nprint(native_functions['w7'](-2147483648,-1))\n"],{encoding:"utf8"});
  if(python.error?.code!=="ENOENT"){assert.equal(python.status,0,python.stderr);assert.equal(python.stdout.trim(),"1");}
});
test("word proof lowering establishes exact identities and never invents a native linear proof",async()=>{
  const p=compileNative("fn cancellation(a:int)->int ensures result==0 = u32_xor(a,a); "+
    "fn rotation(a:int)->int ensures result==u32(a) = u32_rotr(u32_rotl(a,13),13); "+
    "fn range(a:int)->int ensures 0<=result && result<4294967296 = u32(a); "+
    "fn false_claim(a:int)->int ensures result==1 = u32_xor(a,a);");
  const native=await createNativeVerifier({solver:"native"});
  try{const report=await native.checkProgram(p);assert.ok(report.functions.every(f=>f.status==="unknown"));}finally{await native.close();}
  const solver=await createNativeVerifier({solver:"z3",timeoutMs:5000});
  try{
    const report=await solver.checkProgram(p);
    assert.deepEqual(report.functions.map(f=>f.status),["proven","proven","proven","failed"]);
  }finally{await solver.close();}
});
test("source-owned SHA-256 seed reproduces exactly and its declared workspace contract is proven",async()=>{
  const target=bootstrapTargets.find(t=>t.source==="selfhost/sha256.gs"),p=compileNative(readSelfhostSource(target));
  assert.equal(p.semanticHash,nativeSha256SemanticHash);
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../scripts/legacy-archive/generated/native-sha256.mjs",import.meta.url),"utf8"));
  assert.deepEqual(Array.from(runNativeProgram(p,"sha256_workspace",{}),Number),initialWords);
  const v=await createNativeVerifier({solver:"native"});
  try{const report=await v.checkProgram(p);assert.equal(report.functions.find(f=>f.name==="sha256_workspace").status,"proven");}finally{await v.close();}
});
test("SHA-256 known-answer vectors, arbitrary split points and interleaved streams",()=>{
  const vectors=[
    ["","e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
    ["abc","ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
    ["abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq","248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"]
  ];
  for(const [msg,expected] of vectors)assert.equal(nativeSha256(Buffer.from(msg)).toString("hex"),expected);
  assert.equal(nativeSha256(Buffer.alloc(1000000,97)).toString("hex"),"cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0");
  for(const n of [0,1,7,31,55,56,57,63,64,65,119,120,121,127,128,129,4095,4096,4097,65535,65536,65537]){
    const data=pattern(n),expected=sha(data);assert.deepEqual(nativeSha256(data),expected);
    for(const split of [1,7,55,63,64,65,257,1024]){
      const hash=createNativeSha256(),parallel=createNativeSha256();
      for(let i=0;i<data.length;i+=split){hash.update(data.subarray(i,i+split));parallel.update(data.subarray(i,i+split));}
      assert.deepEqual(hash.digest(),expected);assert.deepEqual(parallel.digest(),expected);
      assert.throws(()=>hash.digest(),/finalized/);
    }
  }
});
test("GS HMAC and HKDF agree with RFC vectors and independent standard implementations",()=>{
  const key=Buffer.alloc(20,0x0b),data=Buffer.from("Hi There");
  assert.equal(nativeHmacSha256(key,data).toString("hex"),"b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7");
  for(const k of [0,1,31,32,63,64,65,131,256]){
    const key=pattern(k);
    for(const n of [0,1,55,56,64,129,4096]){
      const data=pattern(n),expected=hmac(key,data),stream=createNativeHmacSha256(key);
      assert.deepEqual(nativeHmacSha256(key,data),expected);
      for(let i=0;i<n;i+=13)stream.update(data.subarray(i,i+13));
      assert.deepEqual(stream.digest(),expected);assert.throws(()=>stream.update(data),/finalized/);
    }
  }
  const ikm=Buffer.alloc(22,11),salt=Buffer.from("000102030405060708090a0b0c","hex"),info=Buffer.from("f0f1f2f3f4f5f6f7f8f9","hex");
  assert.equal(nativeHkdfSha256(ikm,{salt,info,length:42}).toString("hex"),"3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865");
  for(const length of [0,1,31,32,33,42,256,8160]){
    const context=Buffer.from("GS HKDF");
    const expected=length===0?Buffer.alloc(0):Buffer.from(hkdfSync("sha256",ikm,salt,context,length));
    assert.deepEqual(nativeHkdfSha256(ikm,{salt,info:context,length}),expected);
  }
  assert.throws(()=>nativeHkdfSha256(ikm,{length:8161}),/extent/);
});
test("SHA compression executes directly as verified isolated native x86 ELF without host crypto",{skip:!native},()=>{
  const p=compileNative(source),name="sha256_compress",regionOptions={kind:"u32"},options={regionOptions,isolate:true},
    {image,manifest}=compileNativeLinuxExecutable(p,name,options),dir=mkdtempSync(join(tmpdir(),"gs-sha256-elf-"));
  try{
    assert.deepEqual(verifyNativeLinuxExecutable(p,name,image,options),manifest);
    const file=join(dir,"sha"),input=Buffer.alloc(8+initialWords.length*4);
    input.writeBigUInt64LE(BigInt(initialWords.length));initialWords.forEach((w,i)=>input.writeUInt32LE(w,8+i*4));
    input.writeUInt32LE(0x61626380,8+16*4);input.writeUInt32LE(24,8+31*4);
    writeFileSync(file,image,{mode:0o700});
    const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
    assert.equal(r.status,0,String(r.error??r.signal));assert.equal(r.stdout.length,initialWords.length*4);
    const digest=Buffer.alloc(32);
    for(let i=0;i<8;i++)digest.writeUInt32BE(r.stdout.readUInt32LE(i*4),i*4);
    assert.deepEqual(digest,sha(Buffer.from("abc")));
    const workspace=Array.from({length:initialWords.length},(_,i)=>BigInt(input.readUInt32LE(8+i*4)));
    assert.deepEqual(Array.from({length:initialWords.length},(_,i)=>BigInt(r.stdout.readUInt32LE(i*4))),Array.from(runNativeProgram(p,name,{s:workspace})));
    assert.ok(manifest.runtime.isolation);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("existing encrypted binary format interoperates between host and GS SHA/HMAC/HKDF backends",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-crypto-store-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const key=pattern(32),data=pattern(131079),other=Buffer.concat([data,Buffer.from("other")]);
  const host=openNativeBinaryStore(dir,{key}),gs=openNativeBinaryStore(dir,{key,hashBackend:"gs"});
  const a=await gs.put(data),b=await host.put(other);
  assert.equal(a.hash,sha(data).toString("hex"));assert.equal(b.hash,sha(other).toString("hex"));
  assert.deepEqual(host.audit(a.hash,a.size),{hash:a.hash,size:a.size});
  assert.deepEqual(gs.audit(b.hash,b.size),{hash:b.hash,size:b.size});
  const r=gs.acquireRead(b.hash,b.size),chunks=[];
  for await(const chunk of r.stream({start:65530,length:29}))chunks.push(chunk);
  assert.deepEqual(Buffer.concat(chunks),other.subarray(65530,65559));
  assert.equal((await host.put(data)).created,false);assert.equal((await gs.put(other)).created,false);
  assert.throws(()=>openNativeBinaryStore(dir,{key:Buffer.alloc(32),hashBackend:"gs"}),/key mismatch/);
  const path=join(dir,a.hash.slice(0,2),a.hash.slice(2)),damaged=readFileSync(path);damaged[90]^=1;writeFileSync(path,damaged);
  assert.throws(()=>gs.audit(a.hash,a.size),/header authentication/);
  assert.throws(()=>host.audit(a.hash,a.size),/header authentication/);
});

test("64-bit pair rotation retains exact modulo semantics across all word representations",async()=>{
  const p=compileNative("fn pair(a:int,b:int,c:int)->int=u32_rotl_pair(a,b,c);"),
    q=importNativeProgramGraph(exportNativeProgramGraph(p)),
    js=await import("data:text/javascript;base64,"+Buffer.from(emitNativeModule(p)).toString("base64")),
    reference=(a,b,c)=>{
      const low=BigInt.asUintN(32,a),high=BigInt.asUintN(32,b),x=low+high*4294967296n,k=((c%64n)+64n)%64n;
      return ((x*2n**k)%(2n**64n)+x/2n**(64n-k))%4294967296n;
    };
  assert.equal(p.semanticHash,q.semanticHash);
  for(const specialize of [true,false]){
    const code=compileNativeRecordBuffer(p,{...layout,entries:["pair"],specialize}),
      memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports;
    for(const a of [-9007199254740991n,-1n,0n,1n,2147483648n,4294967295n,9007199254740991n])
      for(const b of [-4294967297n,-1n,0n,1n,2147483649n,4294967295n])
        for(let c=-65n;c<=65n;c++){
          const expected=reference(a,b,c);
          assert.equal(runNativeProgram(q,"pair",{a,b,c}),expected);
          assert.equal(js.nativeFunctions.pair(a,b,c),expected);
          assert.equal(run.pair(0,a,b,c),expected);
        }
  }
  const a=(1n<<300n)+3n,b=-(1n<<222n)+7n,c=(1n<<200n)+32n;
  assert.equal(runNativeProgram(p,"pair",{a,b,c}),7n);
  assert.throws(()=>compileNative("fn f(a:int,b:int)->int=u32_rotl_pair(a,b);"),/incompatible operands/);
  assert.throws(()=>compileNative("fn f(a:int,b:bool)->int=u32_rotl_pair(a,b,1);"),/incompatible operands/);
  const python=spawnSync("python3",["-c",emitNativePythonScalarModule(p)+"\nprint(native_functions['pair'](1,2147483648,1))\n"],{encoding:"utf8"});
  if(python.error?.code!=="ENOENT"){assert.equal(python.status,0,python.stderr);assert.equal(python.stdout.trim(),"3");}
});
test("finite word theory proves pair rotation composition and rejects a false contract",async()=>{
  const p=compileNative("fn zero(a:int,b:int)->int ensures result==u32(a) = u32_rotl_pair(a,b,0); "+
    "fn swap(a:int,b:int)->int ensures result==u32(b) = u32_rotl_pair(a,b,32); "+
    "fn inverse(a:int,b:int)->int ensures result==u32(a) = u32_rotl_pair(u32_rotl_pair(a,b,13),u32_rotl_pair(b,a,13),51); "+
    "fn wrong(a:int,b:int)->int ensures result==u32(a) = u32_rotl_pair(a,b,32);");
  const solver=await createNativeVerifier({solver:"z3",timeoutMs:5000});
  try{const result=await solver.checkProgram(p);assert.deepEqual(result.functions.map(f=>f.status),["proven","proven","proven","failed"]);}
  finally{await solver.close();}
});

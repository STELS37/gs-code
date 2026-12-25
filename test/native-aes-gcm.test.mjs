import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,renameSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createCipheriv,createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {kernelHex} from "../scripts/legacy-archive/generated/native-aes-gcm.mjs";
import {nativeAes256GcmSeal as seal,nativeAes256GcmOpen as open} from "../src/native-deployment.mjs";
import {openNativeBinaryStore} from "../src/native-deployment.mjs";

const source=readFileSync(new URL("../src/selfhost/aes-gcm.gs",import.meta.url),"utf8");
const native=process.platform==="linux"&&process.arch==="x64";
const hex=s=>Buffer.from(s,"hex");
const pack=(words,offset,bytes)=>{for(let i=0;i<bytes.length;i++)words[offset+(i>>>2)]|=bytes[i]<<(24-8*(i&3));};
function unpack(words,offset,length){
  const b=Buffer.alloc(length);for(let i=0;i<length;i++)b[i]=words[offset+(i>>>2)]>>>(24-8*(i&3));return b;
}
const options={regionOptions:{kind:"u32",entryDomains:{ab:[0,4096],db:[0,4096],an:[0,65536],dn:[0,65536]}},isolate:true};
function fixture(key,nonce,aad,data,tag){
  const ab=Math.ceil(aad.length/16),db=Math.ceil(data.length/16),base=104+4*ab,words=new Uint32Array(base+4*db);
  pack(words,0,key);pack(words,88,nonce);pack(words,104,aad);pack(words,base,data);
  if(tag)pack(words,96,tag);
  return {words,base,ab,db,an:aad.length,dn:data.length};
}
function oracle(key,iv,aad,plain){
  const c=createCipheriv("aes-256-gcm",key,iv);c.setAAD(aad);
  return {ciphertext:Buffer.concat([c.update(plain),c.final()]),tag:c.getAuthTag()};
}
function generated(n,salt){
  const b=Buffer.alloc(n);let v=(salt+1)>>>0;
  for(let i=0;i<n;i++){v=(Math.imul(v,1664525)+1013904223)>>>0;b[i]=v>>>24;}
  return b;
}
function flip(bytes,i=0){const b=Buffer.from(bytes);b[i%b.length]^=1;return b;}
function machine(){
  const memory=new WebAssembly.Memory({initial:3}),run=new WebAssembly.Instance(new WebAssembly.Module(hex(kernelHex)),{env:{memory}}).exports;
  return {memory,run,apply(name,f){
    const words=new Uint32Array(memory.buffer,0,f.words.length);words.set(f.words);
    assert.equal(run[name](words.length,0,BigInt(f.ab),BigInt(f.db),BigInt(f.an),BigInt(f.dn)),1);
    return Uint32Array.from(words);
  }};
}
test("AES-GCM GS bootstrap is reproducible and matches standard AES-256 vectors",()=>{
  const p=compileNative(source),target=bootstrapTargets.find(t=>t.source==="selfhost/aes-gcm.gs");
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const {memory,run}=machine(),words=new Uint32Array(memory.buffer,0,104);
  pack(words,0,hex("000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f"));
  assert.equal(run.aes256_expand(104,0),1);
  assert.deepEqual(unpack(words,56,16),hex("24fc79ccbf0979e9371ac23c6d68de36"));
  pack(words,60,hex("00112233445566778899aabbccddeeff"));
  assert.equal(run.aes256_block(104,0),1);
  assert.deepEqual(unpack(words,60,16),hex("8ea2b7ca516745bfeafc49904b496089"));
  const key=Buffer.alloc(32),nonce=Buffer.alloc(12),aad=Buffer.alloc(0);
  assert.deepEqual(seal(key,nonce,aad,Buffer.alloc(0)),{ciphertext:Buffer.alloc(0),tag:hex("530f8afbc74536b9a963b4f1c4cb738b")});
  const expected={ciphertext:hex("cea7403d4d606b6e074ec5d3baf39d18"),tag:hex("d0d1c8a799996bf0265b98b5d48ab919")};
  assert.deepEqual(seal(key,nonce,aad,Buffer.alloc(16)),expected);
  assert.deepEqual(open(key,nonce,aad,expected.ciphertext,expected.tag),Buffer.alloc(16));
});
test("the composite-field S-box exhaustively matches the FIPS field definition",()=>{
  const p=compileNative(source),c=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],
    entries:["aes_subword"],entryDomains:{aes_subword:{x:[0,4294967295]}},relocatable:true,multiRegion:true});
  const run=new WebAssembly.Instance(new WebAssembly.Module(c.bytes),{env:{memory:new WebAssembly.Memory({initial:1})}}).exports.aes_subword;
  const mul=(x,y)=>{
    let z=0;
    for(let i=0;i<8;i++){if(y&1)z^=x;x=((x<<1)^((x&128)?0x11b:0))&255;y>>>=1;}
    return z;
  };
  const box=x=>{
    let a=1;for(let i=0;i<254;i++)a=mul(a,x);
    const rot=n=>((a<<n)|(a>>>(8-n)))&255;
    return a^rot(1)^rot(2)^rot(3)^rot(4)^99;
  };
  const expected=word=>[24,16,8,0].reduce((z,shift)=>(z|(box((word>>>shift)&255)<<shift))>>>0,0);
  for(let i=0;i<256;i++){
    const word=(i*0x01010101)>>>0;
    assert.equal(Number(run(BigInt(word))),expected(word));
    const mixed=(i<<24|((i+37)&255)<<16|((i*3)&255)<<8|((i+193)&255))>>>0;
    assert.equal(Number(run(BigInt(mixed))),expected(mixed));
  }
  for(let i=0;i<1000;i++){
    const word=Math.imul(i,2654435761)>>>0;
    assert.equal(Number(run(BigInt(word))),expected(word));
  }
});
test("AES-GCM matches independent library across record boundaries and rejects altered inputs",()=>{
  const sizes=[0,1,2,3,4,5,15,16,17,31,32,33,63,64,65,127,255,4097,65535,65536];
  let n=0;
  for(const size of sizes)for(const aadSize of [0,1,15,16,17,20,32,63]){
    const k=generated(32,++n),nonce=generated(12,n+900),aad=generated(aadSize,n+1800),data=generated(size,n+2700);
    const expected=oracle(k,nonce,aad,data),actual=seal(k,nonce,aad,data);
    assert.deepEqual(actual,expected);
    assert.deepEqual(open(k,nonce,aad,expected.ciphertext,expected.tag),data);
    assert.throws(()=>open(k,nonce,aad,expected.ciphertext,flip(expected.tag,n)),/authentication failed/);
    if(size&&size<1000)assert.throws(()=>open(k,nonce,aad,flip(expected.ciphertext,n),expected.tag),/authentication failed/);
    if(aadSize&&size<1000)assert.throws(()=>open(k,nonce,flip(aad,n),expected.ciphertext,expected.tag),/authentication failed/);
    if(size<1000){
      assert.throws(()=>open(flip(k),nonce,aad,expected.ciphertext,expected.tag),/authentication failed/);
      assert.throws(()=>open(k,flip(nonce),aad,expected.ciphertext,expected.tag),/authentication failed/);
    }
  }
  // Verify the complete admitted AAD extent and all partial word forms.
  const key=generated(32,19),nonce=generated(12,31),aad=generated(65536,33),data=generated(17,99);
  const expected=oracle(key,nonce,aad,data);assert.deepEqual(seal(key,nonce,aad,data),expected);
  assert.deepEqual(open(key,nonce,aad,expected.ciphertext,expected.tag),data);
  assert.throws(()=>seal(Buffer.alloc(31),nonce,aad,data),/extent/);
  assert.throws(()=>seal(key,Buffer.alloc(11),aad,data),/extent/);
  assert.throws(()=>open(key,nonce,aad,expected.ciphertext,Buffer.alloc(15)),/extent/);
  assert.throws(()=>open(key,nonce,aad,expected.ciphertext),/tag required/);
});
test("native open authenticates before CTR and canonicalizes untrusted padding",()=>{
  const p=compileNative(source),m=machine(),key=generated(32,15),nonce=generated(12,23),aad=generated(3,26),data=generated(17,37),expected=oracle(key,nonce,aad,data);
  const f=fixture(key,nonce,aad,data);
  // Physical unused tail bytes are not authenticated user bytes.
  f.words[104]|=255;f.words[105]=123;f.words[106]=456;f.words[107]=789;
  f.words[f.base+4]|=0xffffff;f.words[f.base+5]=123;f.words[f.base+6]=456;f.words[f.base+7]=789;
  const result=m.apply("aes256_gcm_seal",f);
  assert.equal(result[100],1);
  assert.ok(result.subarray(0,96).every(x=>x===0));
  assert.deepEqual(unpack(result,f.base,data.length),expected.ciphertext);
  assert.deepEqual(unpack(result,96,16),expected.tag);
  const reference=runNativeProgram(p,"aes256_gcm_seal",{s:Array.from(f.words),ab:f.ab,db:f.db,an:f.an,dn:f.dn});
  assert.deepEqual(Array.from(result,BigInt),Array.from(reference,BigInt));
  const bad=fixture(key,nonce,aad,expected.ciphertext,flip(expected.tag));
  const rejected=m.apply("aes256_gcm_open",bad);
  assert.equal(rejected[100],0);
  assert.ok(rejected.subarray(0,96).every(x=>x===0));
  assert.deepEqual(unpack(rejected,bad.base,data.length),expected.ciphertext);
  const invalid={...f,dn:data.length+16};
  const notAdmitted=m.apply("aes256_gcm_seal",invalid);assert.equal(notAdmitted[100],0);assert.ok(notAdmitted.subarray(0,96).every(x=>x===0));
});
test("GS GCM seal and open execute as standalone isolated Linux programs",{skip:!native},()=>{
  const p=compileNative(source),dir=mkdtempSync(join(tmpdir(),"gs-native-gcm-"));
  try{
    const key=generated(32,101),nonce=generated(12,103),aad=generated(20,107),data=generated(71,109),expected=oracle(key,nonce,aad,data);
    for(const name of ["aes256_gcm_seal","aes256_gcm_open"]){
      const {image,manifest}=compileNativeLinuxExecutable(p,name,options);
      assert.deepEqual(verifyNativeLinuxExecutable(p,name,image,options),manifest);assert.ok(manifest.runtime.isolation);
      const file=join(dir,name);writeFileSync(file,image,{mode:0o700});
      const variants=name.endsWith("seal")?[fixture(key,nonce,aad,data)]:[
        fixture(key,nonce,aad,expected.ciphertext,expected.tag),fixture(key,nonce,aad,expected.ciphertext,flip(expected.tag))];
      for(const [i,f] of variants.entries()){
        const input=Buffer.alloc(40+4*f.words.length);
        [f.words.length,f.ab,f.db,f.an,f.dn].forEach((x,i)=>input.writeBigUInt64LE(BigInt(x),8*i));
        f.words.forEach((x,i)=>input.writeUInt32LE(x,40+4*i));
        const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
        assert.equal(r.status,0,String(r.error??r.signal));assert.equal(r.stdout.length,4*f.words.length);
        const words=Uint32Array.from({length:f.words.length},(_,i)=>r.stdout.readUInt32LE(i*4));
        assert.equal(words[100],i===0?1:0);
        assert.ok(words.subarray(0,96).every(x=>x===0));
        if(name.endsWith("seal")){assert.deepEqual(unpack(words,f.base,data.length),expected.ciphertext);assert.deepEqual(unpack(words,96,16),expected.tag);}
        else assert.deepEqual(unpack(words,f.base,data.length),i===0?data:expected.ciphertext);
      }
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("the existing encrypted object format interoperates with the complete GS crypto backend",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-crypto-interoperable-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const key=generated(32,187),data=generated(131079,191),other=Buffer.concat([data,Buffer.from("other")]);
  const host=openNativeBinaryStore(dir,{key}),gs=openNativeBinaryStore(dir,{key,cryptoBackend:"gs"});
  const a=await gs.put(data),b=await host.put(other);
  assert.equal(a.hash,createHash("sha256").update(data).digest("hex"));
  assert.deepEqual(host.audit(a.hash),{hash:a.hash,size:a.size});assert.deepEqual(gs.audit(b.hash),{hash:b.hash,size:b.size});
  const descriptor=gs.acquireRead(b.hash,b.size),parts=[];
  for await(const chunk of descriptor.stream({start:65530,length:29}))parts.push(chunk);
  assert.deepEqual(Buffer.concat(parts),other.subarray(65530,65559));
  assert.equal((await host.put(data)).created,false);assert.equal((await gs.put(other)).created,false);
  assert.throws(()=>openNativeBinaryStore(dir,{key:generated(32,193),cryptoBackend:"gs"}),/key mismatch/);
  const file=join(dir,a.hash.slice(0,2),a.hash.slice(2)),bytes=readFileSync(file),damaged=Buffer.from(bytes);
  damaged[120+65536+7]^=1;writeFileSync(file,damaged);
  for(const store of [host,gs]){
    const read=store.acquireRead(a.hash,a.size);
    try{assert.throws(()=>read.prepare({start:0,length:1}),/block authentication failed/);}finally{read.close();}
    assert.throws(()=>store.audit(a.hash),/block authentication failed/);
  }
  writeFileSync(file,bytes);assert.deepEqual(gs.audit(a.hash),{hash:a.hash,size:a.size});
});

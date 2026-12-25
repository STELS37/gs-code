import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {openNativeResidentMlKem,openNativeResidentMlDsa} from "../src/native-deployment.mjs";
import {createNativeComposedMlKem,createNativeComposedMlDsa} from "../src/native-deployment.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeRecordBuffer} from "../src/native-record-buffer.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {readSelfhostSource} from "../src/selfhost/modules.mjs";
import {initialWords as keccakWords} from "../scripts/legacy-archive/generated/native-keccak.mjs";
import {initialWords as polynomialWords} from "../scripts/legacy-archive/generated/native-mlkem-polynomial.mjs";
import {createNativeSha3,nativeSha3,createNativeShake,nativeShake,nativeKeccakSemanticHash,
  nativeMlKemNtt,nativeMlKemInverseNtt,nativeMlKemMultiplyNtts,nativeMlKemPolynomialMultiply,nativeMlKemPolynomialSemanticHash,
  nativeMlKemKeyGen,nativeMlKemKeyGenFromSeed,nativeMlKemEncapsulate,nativeMlKemEncapsulateFromSeed,nativeMlKemDecapsulate,
  nativeMlDsaNtt,nativeMlDsaInverseNtt,nativeMlDsaMultiplyNtts,nativeMlDsaPolynomialMultiply,nativeMlDsaPolynomialSemanticHash,
  nativeMlDsaKeyGen,nativeMlDsaKeyGenFromSeed,nativeMlDsaSign,nativeMlDsaSignFromRandomness,nativeMlDsaVerify} from "../src/native-deployment.mjs";
import {initialWords as dsaWords} from "../scripts/legacy-archive/generated/native-mldsa-polynomial.mjs";
const native=process.platform==="linux"&&process.arch==="x64";
const load=name=>compileNative(readFileSync(new URL("../src/selfhost/"+name+".gs",import.meta.url),"utf8"));
const bytes=n=>Buffer.from(Array.from({length:n},(_,i)=>(i*131+(i>>>3)*17+91)&255));
const q=3329,mod=n=>(n%q+q)%q;
function reverse7(n){return Number.parseInt(n.toString(2).padStart(7,"0").split("").reverse().join(""),2);}
function power(n){let x=1;for(let i=0;i<n;i++)x=x*17%q;return x;}
function referenceForward(poly){
  const a=Array.from(poly);let index=1;
  for(let len=128;len>=2;len/=2)for(let start=0;start<256;start+=2*len){
    const z=power(reverse7(index++));
    for(let j=start;j<start+len;j++){const t=z*a[j+len];a[j+len]=mod(a[j]-t);a[j]=mod(a[j]+t);}
  }
  return Uint16Array.from(a);
}
function referenceMultiply(a,b){
  const result=Array(256).fill(0);
  for(let i=0;i<256;i++)for(let j=0;j<256;j++){
    const k=i+j;result[k%256]+=(k<256?1:-1)*a[i]*b[j];
  }
  return Uint16Array.from(result,mod);
}
test("FIPS 202 SHA-3 profiles and SHAKE streams match independent implementations at rate boundaries",()=>{
  assert.equal(nativeSha3(Buffer.alloc(0)).toString("hex"),"a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a");
  assert.equal(nativeShake(Buffer.alloc(0),32,128).toString("hex"),"7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26");
  for(const [bits,rate] of [[224,144],[256,136],[384,104],[512,72]]){
    for(const size of [0,1,rate-1,rate,rate+1,2*rate-1,2*rate,2*rate+1,4096]){
      const data=bytes(size),expected=createHash("sha3-"+bits).update(data).digest(),h=createNativeSha3(bits),other=createNativeSha3(bits);
      assert.deepEqual(nativeSha3(data,bits),expected);
      for(let at=0;at<size;at+=17){h.update(data.subarray(at,at+17));other.update(data.subarray(at,at+17));}
      assert.deepEqual(h.digest(),expected);assert.deepEqual(other.digest(),expected);
      assert.throws(()=>h.digest(),/closed/);
    }
  }
  for(const [bits,rate] of [[128,168],[256,136]]){
    for(const size of [0,1,rate-1,rate,rate+1,4096]){
      const data=bytes(size),length=3*rate+19,expected=createHash("shake"+bits,{outputLength:length}).update(data).digest();
      const x=createNativeShake(bits),y=createNativeShake(bits);
      for(let at=0;at<size;at+=29){x.update(data.subarray(at,at+29));y.update(data.subarray(at,at+29));}
      assert.equal(x.read(0).length,0);
      const parts=[x.read(rate-1),x.read(1),x.read(rate+3),x.read(rate+16)];
      assert.deepEqual(Buffer.concat(parts),expected);
      assert.deepEqual(y.read(length),expected);assert.deepEqual(nativeShake(data,length,bits),expected);
      assert.throws(()=>x.update(data),/finalized/);x.close();y.close();
      assert.throws(()=>x.read(1),/closed/);
    }
  }
  assert.throws(()=>createNativeSha3(128),/unknown standard profile/);
  assert.throws(()=>nativeShake(Buffer.alloc(0),-1),/output extent/);
});
test("source-owned Keccak and polynomial workspaces reproduce their machine seeds and declared contracts",async()=>{
  for(const [name,hash,words] of [["keccak",nativeKeccakSemanticHash,keccakWords],["mlkem-polynomial",nativeMlKemPolynomialSemanticHash,polynomialWords]]){
    const target=bootstrapTargets.find(t=>t.source==="selfhost/"+name+".gs"),p=compileNative(readSelfhostSource(target));
    assert.equal(p.semanticHash,hash);assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
    const fn=name==="keccak"?"keccak_workspace":"mlkem_workspace";
    assert.deepEqual(Array.from(runNativeProgram(p,fn,{}),Number),words);
    const verifier=await createNativeVerifier({solver:"native"});
    try{const report=await verifier.checkProgram(p);assert.equal(report.functions.find(f=>f.name===fn).status,"proven");}finally{await verifier.close();}
  }
});
test("ML-KEM twiddles derive from the primitive root and every admissible product reduces exactly",()=>{
  for(let i=0;i<128;i++){
    assert.equal(polynomialWords[512+i],power(reverse7(i)));
    assert.equal(polynomialWords[640+i],power(2*reverse7(i)+1));
  }
  assert.equal(power(128),q-1);assert.equal(power(256),1);
  const p=load("mlkem-polynomial"),max=(q-1)*(q-1),c=compileNativeRecordBuffer(p,{
    fields:[{base:0,stride:2,offset:0,kind:"u16"}],entries:["mlkem_reduce_product"],
    relocatable:true,multiRegion:true,entryDomains:{mlkem_reduce_product:{n:[0,max]}},wordABI:true});
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(c.bytes),{env:{memory}}).exports["mlkem_reduce_product$word"];
  for(let n=0;n<=max;n++)if(run(n)!==n%q)assert.fail("wrong field reduction at "+n);
  assert.throws(()=>run(max+1),WebAssembly.RuntimeError);
});
test("FIPS 203 NTT and ring multiplication agree with independent transforms and schoolbook products",()=>{
  let random=0x8ac441e7;
  const next=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random%q;};
  const zero=new Uint16Array(256),one=zero.slice(),x255=zero.slice(),x=zero.slice();one[0]=1;x255[255]=1;x[1]=1;
  const fixtures=[[zero,one],[x255,x],[Uint16Array.from({length:256},()=>q-1),Uint16Array.from({length:256},()=>q-1)]];
  for(let i=0;i<32;i++)fixtures.push([Uint16Array.from({length:256},next),Uint16Array.from({length:256},next)]);
  for(const [a,b] of fixtures){
    const copyA=a.slice(),copyB=b.slice(),na=nativeMlKemNtt(a),nb=nativeMlKemNtt(b),expected=referenceMultiply(a,b);
    assert.deepEqual(na,referenceForward(a));assert.deepEqual(nb,referenceForward(b));
    assert.deepEqual(nativeMlKemInverseNtt(na),a);
    assert.deepEqual(nativeMlKemPolynomialMultiply(a,b),expected);
    assert.deepEqual(nativeMlKemInverseNtt(nativeMlKemMultiplyNtts(na,nb)),expected);
    assert.deepEqual(a,copyA);assert.deepEqual(b,copyB);
  }
  const invalid=one.slice();invalid[0]=q;
  assert.throws(()=>nativeMlKemNtt(invalid),/outside the field/);
  assert.throws(()=>nativeMlKemNtt(new Uint16Array(255)),/256 canonical coefficients/);
  assert.throws(()=>nativeMlKemPolynomialMultiply(one),/second operand/);
});
test("native x86 ELF Keccak and NTT match canonical interpreter with independent entry verification",{skip:!native},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-pq-elf-"));
  try{
    for(const [source,name,kind,words] of [["keccak","keccak_permute","u32",keccakWords],["mlkem-polynomial","mlkem_forward","u16",polynomialWords]]){
      const p=load(source),width=kind==="u16"?2:4,options={regionOptions:{kind},isolate:true},a=compileNativeLinuxExecutable(p,name,options),file=join(dir,source);
      assert.deepEqual(verifyNativeLinuxExecutable(p,name,a.image,options),a.manifest);
      const initial=words.slice();if(kind==="u16")for(let i=0;i<256;i++)initial[i]=(i*79+8)%q;
      const input=Buffer.alloc(8+initial.length*width);input.writeBigUInt64LE(BigInt(initial.length));
      initial.forEach((v,i)=>input.writeUIntLE(v,8+i*width,width));
      writeFileSync(file,a.image,{mode:0o700});const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,String(r.signal??r.error));assert.equal(r.stdout.length,initial.length*width);
      const expected=Array.from(runNativeProgram(p,name,{s:initial}),Number);
      assert.deepEqual(Array.from({length:initial.length},(_,i)=>r.stdout.readUIntLE(i*width,width)),expected);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("shift interval propagation preserves unsigned word semantics over dynamic and signed counts",()=>{
  const p=compileNative("fn f(a:int,b:int)->int=u32_shr(a,b); fn g(a:int,b:int)->int=u32_shl(a,b);"),memory=new WebAssembly.Memory({initial:1});
  for(const specialize of [true,false])for(const domains of [{a:[0,127],b:[0,6]},{a:[0,127],b:[-65,65]},{a:[-100,127],b:[0,31]}]){
    const c=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],entries:["f","g"],
      relocatable:true,multiRegion:true,entryDomains:{f:domains,g:domains},specialize}),
      r=new WebAssembly.Instance(new WebAssembly.Module(c.bytes),{env:{memory}}).exports;
    for(const a of [domains.a[0],0,1,127])for(let b=domains.b[0];b<=domains.b[1];b++){
      assert.equal(r.f(BigInt(a),BigInt(b)),BigInt((a>>>0)>>>b));
      assert.equal(r.g(BigInt(a),BigInt(b)),BigInt((a<<b)>>>0));
    }
  }
});

test("ML-KEM all standard profiles generate, encapsulate and decapsulate with implicit rejection",()=>{
  for(const [set,ekSize,dkSize,ctSize] of [[512,800,1632,768],[768,1184,2400,1088],[1024,1568,3168,1568]]){
    for(let attempt=0;attempt<3;attempt++){
      const seed=Buffer.from(Array.from({length:64},(_,i)=>(i+attempt*97)&255)),entropy=Buffer.alloc(32,99+attempt);
      const {publicKey,privateKey}=nativeMlKemKeyGenFromSeed(seed,set);
      assert.equal(publicKey.length,ekSize);assert.equal(privateKey.length,dkSize);
      const {ciphertext,sharedSecret}=nativeMlKemEncapsulateFromSeed(publicKey,entropy,set);
      assert.equal(ciphertext.length,ctSize);assert.equal(sharedSecret.length,32);
      assert.deepEqual(nativeMlKemDecapsulate(privateKey,ciphertext,set),sharedSecret);
      const invalid=Buffer.from(ciphertext);invalid[attempt]^=1;
      const rejected=nativeMlKemDecapsulate(privateKey,invalid,set);
      assert.deepEqual(rejected,nativeShake(Buffer.concat([seed.subarray(32),invalid]),32));
      assert.notDeepEqual(rejected,sharedSecret);
      const badKey=Buffer.from(publicKey);badKey[0]=255;badKey[1]|=15;
      assert.throws(()=>nativeMlKemEncapsulateFromSeed(badKey,entropy,set),/noncanonical/);
      const badSecret=Buffer.from(privateKey);badSecret[badSecret.length-64]^=1;
      assert.throws(()=>nativeMlKemDecapsulate(badSecret,ciphertext,set),/integrity mismatch/);
      assert.throws(()=>nativeMlKemDecapsulate(privateKey,ciphertext.subarray(1),set),/ciphertext extent/);
      assert.throws(()=>nativeMlKemEncapsulateFromSeed(publicKey,entropy.subarray(1),set),/entropy extent/);
      assert.throws(()=>nativeMlKemKeyGenFromSeed(seed.subarray(1),set),/seed extent/);
    }
    const {publicKey,privateKey}=nativeMlKemKeyGen(set),result=nativeMlKemEncapsulate(publicKey,set);
    assert.deepEqual(nativeMlKemDecapsulate(privateKey,result.ciphertext,set),result.sharedSecret);
  }
  assert.throws(()=>nativeMlKemKeyGenFromSeed(Buffer.alloc(64),640),/parameter set/);
});
const opensslKem=spawnSync("openssl",["list","-kem-algorithms"],{encoding:"utf8"});
test("all ML-KEM profiles match the OpenSSL independent deterministic provider and cross-decapsulate",{skip:opensslKem.status!==0||!opensslKem.stdout.includes("ML-KEM-768")},async()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-mlkem-conformance-"));
  // This public fixture is not an operational key or entropy source.
  const seed=Buffer.from(Array.from({length:64},(_,i)=>i)),entropy=Buffer.alloc(32,99);
  let resident;
  try{
    if(native)resident=await openNativeResidentMlKem({initialBudget:1,timeout:20000});
    const run=args=>{
      const r=spawnSync("openssl",args,{maxBuffer:1024*1024,timeout:10000});
      assert.equal(r.status,0,r.stderr?.toString()??String(r.error));return r.stdout;
    };
    for(const set of [512,768,1024]){
      const key=join(dir,"key"),pub=join(dir,"pub"),ct=join(dir,"ct"),ss=join(dir,"ss");
      run(["genpkey","-algorithm","ML-KEM-"+set,"-pkeyopt","hexseed:"+seed.toString("hex"),"-out",key]);
      const der=run(["pkey","-in",key,"-pubout","-outform","DER"]);
      const {publicKey,privateKey}=nativeMlKemKeyGenFromSeed(seed,set);
      assert.deepEqual(der.subarray(-publicKey.length),publicKey);
      const a=nativeMlKemEncapsulateFromSeed(publicKey,entropy,set);writeFileSync(ct,a.ciphertext);
      assert.deepEqual(run(["pkeyutl","-decap","-inkey",key,"-in",ct]),a.sharedSecret);
      run(["pkey","-in",key,"-pubout","-out",pub]);
      run(["pkeyutl","-encap","-pubin","-inkey",pub,"-out",ct,"-secret",ss,"-pkeyopt","hexikme:"+entropy.toString("hex")]);
      assert.deepEqual(readFileSync(ct),a.ciphertext);assert.deepEqual(readFileSync(ss),a.sharedSecret);
      assert.deepEqual(nativeMlKemDecapsulate(privateKey,readFileSync(ct),set),a.sharedSecret);
      const bad=Buffer.from(a.ciphertext);bad[0]^=1;writeFileSync(ct,bad);
      const rejected=run(["pkeyutl","-decap","-inkey",key,"-in",ct]);
      assert.deepEqual(nativeMlKemDecapsulate(privateKey,bad,set),rejected);
      if(resident){
        const pair=await resident.keyGenFromSeed(seed,set);
        try{
          assert.deepEqual(pair,{publicKey,privateKey});
          assert.deepEqual(await resident.encapsulateFromSeed(pair.publicKey,entropy,set),a);
          assert.deepEqual(await resident.decapsulate(pair.privateKey,a.ciphertext,set),a.sharedSecret);
          assert.deepEqual(await resident.decapsulate(pair.privateKey,bad,set),rejected);
        }finally{pair.privateKey.fill(0);}
      }
      privateKey.fill(0);
    }
    if(resident)assert.equal((await resident.close()).status,0);
  }finally{if(resident)await resident.abort();rmSync(dir,{recursive:true,force:true});}
});
test("ML-KEM compression and decompression exhaust the field and wire domains for every profile width",()=>{
  const p=load("mlkem-polynomial"),names=["mlkem_compress_coefficient","mlkem_decompress_coefficient"],
    c=compileNativeRecordBuffer(p,{fields:[{base:0,stride:2,offset:0,kind:"u16"}],entries:names,relocatable:true,multiRegion:true,
      entryDomains:{mlkem_compress_coefficient:{x:[0,3328],bits:[1,11]},mlkem_decompress_coefficient:{x:[0,2047],bits:[1,11]}},wordABI:true});
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(c.bytes),{env:{memory}}).exports;
  for(let d=1;d<=11;d++){
    const power=2**d;
    for(let x=0;x<3329;x++)assert.equal(run["mlkem_compress_coefficient$word"](x,d),Math.floor((x*power+1664)/3329)%power);
    for(let y=0;y<power;y++)assert.equal(run["mlkem_decompress_coefficient$word"](y,d),Math.floor((y*3329+power/2)/power));
  }
});

test("ML-DSA arithmetic matches FIPS 204 root ordering and independent ring multiplication",()=>{
  const modulus=8380417,mod=n=>(n%modulus+modulus)%modulus;
  const pow=n=>{let x=1753,r=1;while(n){if(n&1)r=r*x%modulus;x=x*x%modulus;n>>=1;}return r;};
  const rev=i=>Number.parseInt(i.toString(2).padStart(8,"0").split("").reverse().join(""),2);
  assert.equal(pow(256),modulus-1);assert.equal(pow(512),1);
  for(let i=0;i<256;i++)assert.equal(dsaWords[512+i],pow(rev(i)));
  const p=load("mldsa-polynomial"),target=bootstrapTargets.find(t=>t.source==="selfhost/mldsa-polynomial.gs");
  assert.equal(p.semanticHash,nativeMlDsaPolynomialSemanticHash);
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const code=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],entries:["mldsa_mul"],relocatable:true,multiRegion:true,
    entryDomains:{mldsa_mul:{a:[0,modulus-1],b:[0,modulus-1]}},wordABI:true});
  const memory=new WebAssembly.Memory({initial:1}),mul=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports["mldsa_mul$word"];
  let rng=0xa32c18ef;const next=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng%modulus;};
  for(const a of [0,1,2,8191,8192,modulus-2,modulus-1])for(const b of [0,1,2,8191,8192,modulus-2,modulus-1])assert.equal(mul(a,b),a*b%modulus);
  for(let i=0;i<100000;i++){const a=next(),b=next();assert.equal(mul(a,b),a*b%modulus);}
  const a=Uint32Array.from({length:256},next),b=Uint32Array.from({length:256},next),forward=nativeMlDsaNtt(a),nb=nativeMlDsaNtt(b);
  const reference=Uint32Array.from({length:256},(_,i)=>{
    const root=pow(2*rev(i)+1);let result=0;
    for(let j=255;j>=0;j--)result=(result*root+a[j])%modulus;
    return result;
  });
  assert.deepEqual(forward,reference);
  assert.deepEqual(nativeMlDsaInverseNtt(forward),a);
  const product=Array(256).fill(0);
  for(let i=0;i<256;i++)for(let j=0;j<256;j++){const k=i+j;product[k&255]=(product[k&255]+(k<256?1:-1)*a[i]*b[j])%modulus;}
  const expected=Uint32Array.from(product,mod);
  assert.deepEqual(nativeMlDsaPolynomialMultiply(a,b),expected);
  assert.deepEqual(nativeMlDsaInverseNtt(nativeMlDsaMultiplyNtts(forward,nb)),expected);
  assert.throws(()=>nativeMlDsaNtt(Uint32Array.from({length:256},()=>modulus)),/outside the field/);
});
test("ML-DSA native x86 projection executes verified full-width products and NTT",{skip:!native},()=>{
  const p=load("mldsa-polynomial"),name="mldsa_forward",options={regionOptions:{kind:"u32"},isolate:true},a=compileNativeLinuxExecutable(p,name,options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,name,a.image,options),a.manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-mldsa-elf-"));
  try{
    const file=join(dir,"ntt"),initial=dsaWords.slice(),input=Buffer.alloc(8+initial.length*4);
    for(let i=0;i<256;i++)initial[i]=(i*78991+2123)%8380417;
    input.writeBigUInt64LE(BigInt(initial.length));initial.forEach((w,i)=>input.writeUInt32LE(w,8+i*4));
    writeFileSync(file,a.image,{mode:0o700});
    const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
    assert.equal(r.status,0,String(r.signal??r.error));
    assert.equal(r.stdout.length,initial.length*4);
    assert.deepEqual(Array.from({length:initial.length},(_,i)=>r.stdout.readUInt32LE(i*4)),Array.from(runNativeProgram(p,name,{s:initial}),Number));
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("ML-DSA rounding exhaustively matches exact integer decomposition for every canonical coefficient",()=>{
  const p=load("mldsa-polynomial"),q=8380417,names=["mldsa_power_high","mldsa_power_low","mldsa_high","mldsa_low"],
    c=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],entries:names,relocatable:true,multiRegion:true,wordABI:true,
      entryDomains:Object.fromEntries(names.map(n=>[n,n.includes("power")?{a:[0,q-1]}:{a:[0,q-1],gamma:[95232,261888]}]))});
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(c.bytes),{env:{memory}}).exports;
  const high=run["mldsa_high$word"],low=run["mldsa_low$word"],pHigh=run["mldsa_power_high$word"],pLow=run["mldsa_power_low$word"];
  for(let x=0;x<q;x++){
    const h=Math.floor((x+4095)/8192),l=x-h*8192;
    if(pHigh(x)!==h||pLow(x)!==(l<0?l+q:l))assert.fail("Power2Round mismatch "+x);
    for(const g of [95232,261888]){
      const alpha=2*g,m=(q-1)/alpha,rounded=Math.floor((x+g-1)/alpha),
        hi=rounded===m?0:rounded,lo=rounded===m?x-q:x-rounded*alpha;
      if(high(x,g)!==hi||low(x,g)!==(lo<0?lo+q:lo))assert.fail("Decompose mismatch "+x+" "+g);
    }
  }
});
test("ML-DSA all pure signature profiles enforce message, key, context and canonical hint bindings",()=>{
  const data=Buffer.from("GS release signing"),ctx=Buffer.from([0,255,10,48]),rnd=Buffer.alloc(32),seed=bytes(32);
  for(const [set,pkSize,skSize,sigSize,k,l,challenge,zBits,omega] of [
    [44,1312,2560,2420,4,4,32,18,80],[65,1952,4032,3309,6,5,48,20,55],[87,2592,4896,4627,8,7,64,20,75]]){
    const {publicKey,privateKey}=nativeMlDsaKeyGenFromSeed(seed,set),opts={context:ctx};
    assert.equal(publicKey.length,pkSize);assert.equal(privateKey.length,skSize);
    const sig=nativeMlDsaSignFromRandomness(privateKey,data,rnd,set,opts);
    assert.equal(sig.length,sigSize);assert.deepEqual(nativeMlDsaSignFromRandomness(privateKey,data,rnd,set,opts),sig);
    assert.ok(nativeMlDsaVerify(publicKey,data,sig,set,opts));
    assert.equal(nativeMlDsaVerify(publicKey,data,sig,set),false);
    assert.equal(nativeMlDsaVerify(publicKey,Buffer.concat([data,Buffer.from([0])]),sig,set,opts),false);
    assert.equal(nativeMlDsaVerify(publicKey,data,sig.subarray(1),set,opts),false);
    assert.equal(nativeMlDsaVerify(publicKey.subarray(1),data,sig,set,opts),false);
    const bad=Buffer.from(sig);bad[0]^=1;assert.equal(nativeMlDsaVerify(publicKey,data,bad,set,opts),false);
    const offset=challenge+32*zBits*l,invalid=Buffer.from(sig);
    invalid[offset+omega+k-1]=omega+1;assert.equal(nativeMlDsaVerify(publicKey,data,invalid,set,opts),false);
    const duplicate=Buffer.from(sig);duplicate[offset]=duplicate[offset+1]=3;duplicate[offset+omega]=2;
    assert.equal(nativeMlDsaVerify(publicKey,data,duplicate,set,opts),false);
    const extra=Buffer.from(sig);extra[offset+omega-1]=4;
    if(extra[offset+omega+k-1]<omega)assert.equal(nativeMlDsaVerify(publicKey,data,extra,set,opts),false);
    const other=nativeMlDsaKeyGen(set);
    try{assert.equal(nativeMlDsaVerify(other.publicKey,data,sig,set,opts),false);
      assert.ok(nativeMlDsaVerify(other.publicKey,data,nativeMlDsaSign(other.privateKey,data,set,opts),set,opts));}
    finally{other.privateKey.fill(0);}
    assert.throws(()=>nativeMlDsaSignFromRandomness(privateKey,data,rnd.subarray(1),set),/randomness extent/);
    assert.throws(()=>nativeMlDsaSignFromRandomness(privateKey,data,rnd,set,{context:Buffer.alloc(256)}),/context/);
    assert.throws(()=>nativeMlDsaKeyGenFromSeed(seed.subarray(1),set),/seed extent/);
    const corrupt=Buffer.from(privateKey);corrupt[128]=255;
    assert.throws(()=>nativeMlDsaSignFromRandomness(corrupt,data,rnd,set),/noncanonical secret/);
    corrupt.fill(0);privateKey.fill(0);
  }
});
const opensslDsa=spawnSync("openssl",["list","-signature-algorithms"],{encoding:"utf8"});
test("all ML-DSA profiles match independent OpenSSL keys and deterministic signatures byte for byte",{skip:opensslDsa.status!==0||!opensslDsa.stdout.includes("ML-DSA-65")},async()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-mldsa-conformance-")),seed=Buffer.from(Array.from({length:32},(_,i)=>i)),
    msg=Buffer.from("GS ML-DSA conformance"),rnd=Buffer.alloc(32);
  let resident;
  try{
    if(native)resident=await openNativeResidentMlDsa({initialBudget:1,timeout:20000});
    const run=args=>{
      const r=spawnSync("openssl",args,{maxBuffer:1024*1024,timeout:10000});
      assert.equal(r.status,0,r.stderr?.toString()??String(r.error));return r.stdout;
    };
    const message=join(dir,"message");writeFileSync(message,msg);
    for(const set of [44,65,87]){
      const key=join(dir,"key"),pub=join(dir,"pub"),file=join(dir,"signature");
      run(["genpkey","-algorithm","ML-DSA-"+set,"-pkeyopt","hexseed:"+seed.toString("hex"),"-out",key]);
      const der=run(["pkey","-in",key,"-pubout","-outform","DER"]),pair=nativeMlDsaKeyGenFromSeed(seed,set);
      try{
        assert.deepEqual(der.subarray(-pair.publicKey.length),pair.publicKey);
        if(resident){
          const nativePair=await resident.keyGenFromSeed(seed,set);
          try{assert.deepEqual(nativePair,pair);}finally{nativePair.privateKey.fill(0);}
        }
        run(["pkey","-in",key,"-pubout","-out",pub]);
        for(const context of [Buffer.alloc(0),Buffer.from("GS release")]){
          const opts=context.length?["-pkeyopt","context-string:"+context.toString("ascii")]:[],
            signature=nativeMlDsaSignFromRandomness(pair.privateKey,msg,rnd,set,{context});
          writeFileSync(file,signature);
          run(["pkeyutl","-verify","-rawin","-pubin","-inkey",pub,"-in",message,"-sigfile",file,...opts]);
          const independent=run(["pkeyutl","-sign","-rawin","-inkey",key,"-in",message,"-pkeyopt","deterministic:1",...opts]);
          assert.ok(nativeMlDsaVerify(pair.publicKey,msg,independent,set,{context}));
          assert.deepEqual(independent,signature);
          if(resident){
            const nativeSignature=await resident.signFromRandomness(pair.privateKey,msg,rnd,set,{context});
            assert.deepEqual(nativeSignature,independent);
            assert.ok(await resident.verify(pair.publicKey,msg,independent,set,{context}));
            assert.equal(await resident.verify(pair.publicKey,Buffer.concat([msg,Buffer.from([1])]),nativeSignature,set,{context}),false);
          }
        }
      }finally{pair.privateKey.fill(0);}
    }
    if(resident)assert.equal((await resident.close()).status,0);
  }finally{if(resident)await resident.abort();rmSync(dir,{recursive:true,force:true});}
});

test("shared packed field row kernels reproduce independent transform-domain sums at every profile extent",()=>{
  for(const [name,modulus,width,maximum,initial,product] of [
    ["mlkem",3329,2,4,polynomialWords,nativeMlKemMultiplyNtts],
    ["mldsa",8380417,4,7,dsaWords,nativeMlDsaMultiplyNtts]]){
    const program=load(name+"-polynomial"),entry=name+"_dot",
      code=compileNativeRecordBuffer(program,{fields:[{base:0,stride:width,offset:0,kind:width===2?"u16":"u32"}],entries:[entry],
        relocatable:true,multiRegion:true,minimumRecords:768,entryDomains:{[entry]:{count:[1,maximum]}}}),
      memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports,
      T=width===2?Uint16Array:Uint32Array,view=new DataView(memory.buffer);
    const put=(v,at)=>{for(let i=0;i<v.length;i++){if(width===2)view.setUint16((at+i)*2,v[i],true);else view.setUint32((at+i)*4,v[i],true);}};
    put(initial,0);
    for(let count=1;count<=maximum;count++){
      const left=Array.from({length:count},(_,j)=>T.from({length:256},(_,i)=>(i*71239+j*19283+33)%modulus)),
        right=Array.from({length:count},(_,j)=>T.from({length:256},(_,i)=>(i*i*312+j*18247+59)%modulus)),
        expected=new T(256),at=initial.length;
      for(let j=0;j<count;j++){
        put(left[j],at+256*j);put(right[j],at+256*(count+j));
        const term=product(left[j],right[j]);
        for(let i=0;i<256;i++)expected[i]=(expected[i]+term[i])%modulus;
      }
      assert.equal(run[entry](at+512*count,0,BigInt(count)),1);
      const result=T.from({length:256},(_,i)=>width===2?view.getUint16(i*2,true):view.getUint32(i*4,true));
      assert.deepEqual(result,expected);
      for(let j=0;j<count;j++)for(let i=0;i<256;i++){
        const read=index=>width===2?view.getUint16(index*2,true):view.getUint32(index*4,true);
        assert.equal(read(at+256*j+i),left[j][i]);
        assert.equal(read(at+256*(count+j)+i),right[j][i]);
      }
    }
  }
});

test("Keccak packed batch absorption spans physical pages and preserves all standard streaming profiles",()=>{
  const data=bytes(2*65536+193);
  for(const [bits,rate] of [[224,144],[256,136],[384,104],[512,72]]){
    const expected=createHash("sha3-"+bits).update(data).digest(),h=createNativeSha3(bits);
    assert.deepEqual(nativeSha3(data,bits),expected);
    for(let at=0;at<data.length;at+=rate*17-1)h.update(data.subarray(at,at+rate*17-1));
    assert.deepEqual(h.digest(),expected);
  }
  for(const [bits,rate] of [[128,168],[256,136]]){
    const extent=3*rate+31,expected=createHash("shake"+bits,{outputLength:extent}).update(data).digest(),h=createNativeShake(bits);
    assert.deepEqual(nativeShake(data,extent,bits),expected);
    h.update(data.subarray(0,65521)).update(data.subarray(65521));
    assert.deepEqual(Buffer.concat([h.read(rate+1),h.read(extent-rate-1)]),expected);h.close();
  }
  const p=load("keccak"),code=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],
    entries:["keccak_absorb","keccak_absorb_batch"],relocatable:true,multiRegion:true,minimumRecords:keccakWords.length,
    entryDomains:{keccak_absorb:{n:[0,42]},keccak_absorb_batch:{blocks:[0,5],rate:[18,42]}}});
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(code.bytes),{env:{memory}}).exports,words=new Uint32Array(memory.buffer),offset=keccakWords.length-42;
  for(const rate of [18,26,34,36,42]){
    const block=Uint32Array.from({length:5*rate},(_,i)=>(i*2654435761+123)>>>0);
    words.fill(0);words.set(keccakWords);
    for(let i=0;i<5;i++){words.set(block.subarray(i*rate,(i+1)*rate),offset);assert.equal(run.keccak_absorb(keccakWords.length,0,BigInt(rate)),1);}
    const expected=words.slice(0,50);
    words.fill(0);words.set(keccakWords);words.set(block,offset);
    assert.equal(run.keccak_absorb_batch(offset+block.length,0,5n,BigInt(rate)),1);
    assert.deepEqual(words.slice(0,50),expected);
    assert.deepEqual(words.slice(offset,offset+block.length),block);
    assert.deepEqual(Array.from(words.slice(110,158)),keccakWords.slice(110,158));
  }
});


test("resident ML-KEM rejects malformed keys and preserves implicit rejection for all profiles",{skip:!native},async()=>{
  const w=await openNativeResidentMlKem({timeout:20000});
  try{
    for(const set of [512,768,1024]){
      const seed=bytes(64),entropy=bytes(32),key=await w.keyGenFromSeed(seed,set);
      try{
        const e=await w.encapsulateFromSeed(key.publicKey,entropy,set);
        assert.deepEqual(await w.decapsulate(key.privateKey,e.ciphertext,set),e.sharedSecret);
        const c=Buffer.from(e.ciphertext);c[c.length-1]^=128;
        assert.deepEqual(await w.decapsulate(key.privateKey,c,set),createHash("shake256",{outputLength:32}).update(seed.subarray(32)).update(c).digest());
        const pk=Buffer.from(key.publicKey);pk[0]=255;pk[1]|=15;
        await assert.rejects(w.encapsulateFromSeed(pk,entropy,set),/invalid encoded key/);
        const sk=Buffer.from(key.privateKey);sk[sk.length-64]^=1;
        try{await assert.rejects(w.decapsulate(sk,e.ciphertext,set),/integrity/);}finally{sk.fill(0);}
        await assert.rejects(w.decapsulate(key.privateKey,c.subarray(1),set),/extent/);
        assert.deepEqual(await w.decapsulate(key.privateKey,e.ciphertext,set),e.sharedSecret);
      }finally{key.privateKey.fill(0);}
    }
    assert.equal((await w.close()).status,0);
  }finally{await w.abort();}
});
test("resident ML-DSA rejects noncanonical hints, malformed keys and mismatched messages without poisoning its session",{skip:!native},async()=>{
  const w=await openNativeResidentMlDsa({capacityBytes:262144,timeout:20000});
  try{
    for(const [set,k,l,challenge,zBits,omega] of [[44,4,4,32,18,80],[65,6,5,48,20,55],[87,8,7,64,20,75]]){
      const key=await w.keyGenFromSeed(bytes(32),set),message=bytes(4097),context=bytes(255),rnd=Buffer.alloc(32);
      try{
        const sig=await w.signFromRandomness(key.privateKey,message,rnd,set,{context});
        assert.deepEqual(sig,nativeMlDsaSignFromRandomness(key.privateKey,message,rnd,set,{context}));
        assert.ok(await w.verify(key.publicKey,message,sig,set,{context}));
        assert.equal(await w.verify(key.publicKey,message,sig,set),false);
        assert.equal(await w.verify(key.publicKey,message,sig.subarray(1),set,{context}),false);
        const at=challenge+32*zBits*l,bad=Buffer.from(sig);
        bad[at+omega+k-1]=omega+1;
        assert.equal(await w.verify(key.publicKey,message,bad,set,{context}),false);
        const dup=Buffer.from(sig);dup[at]=dup[at+1]=3;dup[at+omega]=2;
        assert.equal(await w.verify(key.publicKey,message,dup,set,{context}),false);
        const sk=Buffer.from(key.privateKey);sk[128]=255;
        try{await assert.rejects(w.signFromRandomness(sk,message,rnd,set,{context}),/invalid encoded key/);}finally{sk.fill(0);}
        await assert.rejects(w.signFromRandomness(key.privateKey,message,rnd,set,{context:Buffer.alloc(256)}),/context/);
        await assert.rejects(w.signFromRandomness(key.privateKey,Buffer.alloc(262144),rnd,set),/capacity/);
        assert.ok(await w.verify(key.publicKey,message,sig,set,{context}));
      }finally{key.privateKey.fill(0);}
    }
    assert.equal((await w.close()).status,0);
  }finally{await w.abort();}
});
test("shared packed bit codec round trips every coefficient width and relocated sponge matches all FIPS 202 rates",()=>{
  const source=n=>readFileSync(new URL("../src/selfhost/"+n+".gs",import.meta.url),"utf8"),
    p=compileNative(source("keccak")+"\n"+source("pq-packed")+
      "\nfn codec(s:ints,width:int)->ints=pq_unpack(pq_pack(s,0,300,width),300,600,width);"+
      "\nfn sponge(s:ints,size:int,rate:int,suffix:int,length:int)->ints=pq_hash(s,800,1000,size,1600,rate,suffix,length);"),
    entries=["codec","sponge"],c=compileNativeRecordBuffer(p,{fields:[{base:0,stride:4,offset:0,kind:"u32"}],
      entries,relocatable:true,multiRegion:true,minimumRecords:2000,entryDomains:{
        codec:{width:[1,24]},sponge:{size:[0,1024],rate:[18,42],suffix:[6,31],length:[0,512]}}}),
    memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(c.bytes),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer),raw=new Uint8Array(memory.buffer);
  for(let width=1;width<=24;width++){
    words.fill(0);const mask=2**width-1,poly=Uint32Array.from({length:256},(_,i)=>Math.imul(i+width,2654435761)&mask);
    words.set(poly);assert.equal(run.codec(2000,0,BigInt(width)),1);assert.deepEqual(words.slice(600,856),poly);
    const expected=Buffer.alloc(32*width);
    for(let i=0;i<256;i++)for(let j=0;j<width;j++)if((poly[i]>>>j)&1)expected[(i*width+j)>>>3]|=1<<((i*width+j)&7);
    assert.deepEqual(Buffer.from(raw.subarray(1200,1200+expected.length)),expected);
    assert.deepEqual(words.slice(0,256),poly);
  }
  for(const [name,rate,suffix,length] of [["sha3-224",36,6,28],["sha3-256",34,6,32],["sha3-384",26,6,48],["sha3-512",18,6,64],
    ["shake128",42,31,401],["shake256",34,31,401]]){
    for(const size of [0,1,4*rate-1,4*rate,4*rate+1,8*rate+3,1024]){
      words.fill(0xdeadbeef);words.set(keccakWords,800);
      const data=bytes(size);raw.set(data,4000);
      const expected=createHash(name,name.startsWith("shake")?{outputLength:length}:undefined).update(data).digest();
      assert.equal(run.sponge(2000,0,BigInt(size),BigInt(rate),BigInt(suffix),BigInt(length)),1);
      assert.deepEqual(Buffer.from(raw.subarray(6400,6400+length)),expected);
      assert.deepEqual(Buffer.from(raw.subarray(4000,4000+size)),data);
      assert.equal(words[799],0xdeadbeef);assert.equal(words[1599],0xdeadbeef);
    }
  }
});

test("whole-graph WASM and resident ELF share canonical PQ transaction encodings",async()=>{
  const kem=createNativeComposedMlKem({initialBudget:1}),dsa=createNativeComposedMlDsa({initialBudget:1,capacityBytes:262144});
  try{
    for(const set of [512,768,1024]){
      const seed=bytes(64),m=bytes(32),pair=await kem.keyGenFromSeed(seed,set);
      try{
        assert.deepEqual(pair,nativeMlKemKeyGenFromSeed(seed,set));
        const e=await kem.encapsulateFromSeed(pair.publicKey,m,set);
        assert.deepEqual(e,nativeMlKemEncapsulateFromSeed(pair.publicKey,m,set));
        assert.deepEqual(await kem.decapsulate(pair.privateKey,e.ciphertext,set),e.sharedSecret);
        const invalid=Buffer.from(e.ciphertext);invalid[0]^=1;
        assert.deepEqual(await kem.decapsulate(pair.privateKey,invalid,set),nativeMlKemDecapsulate(pair.privateKey,invalid,set));
      }finally{pair.privateKey.fill(0);}
    }
    for(const set of [44,65,87]){
      const seed=bytes(32),rnd=Buffer.alloc(32),message=bytes(4097),context=bytes(255),pair=await dsa.keyGenFromSeed(seed,set);
      try{
        assert.deepEqual(pair,nativeMlDsaKeyGenFromSeed(seed,set));
        const sig=await dsa.signFromRandomness(pair.privateKey,message,rnd,set,{context});
        assert.deepEqual(sig,nativeMlDsaSignFromRandomness(pair.privateKey,message,rnd,set,{context}));
        assert.ok(await dsa.verify(pair.publicKey,message,sig,set,{context}));
        assert.equal(await dsa.verify(pair.publicKey,message,sig,set),false);
      }finally{pair.privateKey.fill(0);}
    }
  }finally{kem.close();dsa.close();}
  await assert.rejects(kem.keyGen(),/closed/);
  await assert.rejects(dsa.keyGen(),/closed/);
});


test("grouped NTT stages retain flattened order for aliases, short regions and ordinary transforms",()=>{
  for(const name of ["mlkem","mldsa"]){
    const source=readFileSync(new URL("../src/selfhost/"+name+"-polynomial.gs",import.meta.url),"utf8"),
      p=compileNative(source+"\nfn flat_forward(s:ints,stage:int,base:int)->ints=iterate("+name+"_forward_butterfly,128,s,base,stage);"+
        "\nfn flat_inverse(s:ints,stage:int,base:int)->ints=iterate("+name+"_inverse_butterfly,128,s,base,stage);"),
      q=name==="mlkem"?3329:8380417,words=(name==="mlkem"?polynomialWords:dsaWords).slice();
    for(const direction of ["forward","inverse"])for(const [stage,base,count] of [[0,0,768],[2,0,768],[4,256,768],[4,512,768],
      [4,510,768],[5,600,768],[6,-3,768],[3,0,137],[3,120,0],[7,0,768],[-1,0,768],[33,0,768]]){
      const s=Array.from({length:count},(_,i)=>i<512?(i*7919+17)%q:words[i]??0),
        args={s,stage,base},expected=runNativeProgram(p,"flat_"+direction,args);
      assert.deepEqual(runNativeProgram(p,name+"_"+direction+"_stage",args),expected);
    }
  }
});

import test,{after} from "node:test";
import assert from "node:assert/strict";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {createHash,createHmac,pbkdf2Sync} from "node:crypto";
import {runNativeProgram} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {readScramProgram,compileScramEntry} from "../scripts/legacy-archive/build-native-scram.mjs";

const linux=process.platform==="linux"&&process.arch==="x64",program=readScramProgram();
const pattern=n=>Buffer.from(Array.from({length:n},(_,i)=>(i*131+n*17+91)&255));
function pack(value,fill=0xa5){const b=Buffer.from(value),out=Buffer.alloc(Math.ceil(b.length/4)*4,fill);b.copy(out);return out;}
function words(b){return Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(4*i)));}
function bytes(w){const b=Buffer.alloc(w.length*4);w.forEach((v,i)=>b.writeUInt32LE(Number(v),i*4));return b;}
function frame(regions,scalars){const header=Buffer.alloc(8*(regions.length+scalars.length));
  regions.forEach((b,i)=>header.writeBigUInt64LE(BigInt(b.length/4),8*i));
  scalars.forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*(regions.length+i)));
  return Buffer.concat([header,...regions]);
}
let directory;const binaries=new Map();
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
function artifact(name,mode="auto"){
  const key=name+mode;if(binaries.has(key))return binaries.get(key);
  directory??=mkdtempSync(join(tmpdir(),"gs-scram-tests-"));
  const built=compileScramEntry(program,name,{cryptoAcceleration:mode}),file=join(directory,key);
  writeFileSync(file,built.image,{mode:0o700});const value={...built,file};binaries.set(key,value);return value;
}
function launch(name,input,mode="auto"){return spawnSync(artifact(name,mode).file,[],{input,env:{PATH:""},timeout:15000,maxBuffer:8*1024*1024});}
function native(name,regions,scalars,mode="auto"){
  const r=launch(name,frame(regions,scalars),mode);assert.equal(r.status,0,r.error?.message??r.stderr?.toString());
  assert.equal(r.stdout.length,regions[0].length);return r.stdout;
}
function stateCode(s){return s.length>=4?s.readUInt32LE(0):undefined;}
function message(s){const start=s.readUInt32LE(4),n=s.readUInt32LE(8);return s.subarray(start,start+n);}
function cleanFailure(s,code){assert.equal(stateCode(s),code);if(s.length>=16)assert.equal(s.readUInt32LE(12),4);
  for(let i=0;i<s.length;i++)if(i!==0&&i!==12)assert.equal(s[i],0,`failure byte ${i}`);
}
function begun({user="user",nonce="client-nonce",channelType="",channel=Buffer.alloc(0),flag=0,capacity=2048,model=false,mode="auto"}={}){
  user=Buffer.from(user);nonce=Buffer.from(nonce);channelType=Buffer.from(channelType);channel=Buffer.from(channel);
  const s=Buffer.alloc(capacity*4,0xa5),regions=[s,pack(user),pack(nonce),pack(channelType),pack(channel)],scalars=[user.length,nonce.length,channelType.length,channel.length,flag];
  if(!model)return native("scram_begin",regions,scalars,mode);
  return bytes(runNativeProgram(program,"scram_begin",{s:words(s),user:words(regions[1]),userBytes:BigInt(user.length),nonce:words(regions[2]),nonceBytes:BigInt(nonce.length),channelType:words(regions[3]),typeBytes:BigInt(channelType.length),channel:words(regions[4]),channelBytes:BigInt(channel.length),flag:BigInt(flag)}));
}
function continued(s,server,password="pencil",{limit=10000,model=false,mode="auto"}={}){
  server=Buffer.from(server);password=Buffer.from(password);
  if(!model)return native("scram_continue",[s,pack(password),pack(server)],[password.length,server.length,limit],mode);
  return bytes(runNativeProgram(program,"scram_continue",{s:words(s),password:words(pack(password)),passwordBytes:BigInt(password.length),input:words(pack(server)),n:BigInt(server.length),maxIterations:BigInt(limit)}));
}
function finished(s,server,{model=false,mode="auto"}={}){
  server=Buffer.from(server);if(!model)return native("scram_finish",[s,pack(server)],[server.length],mode);
  return bytes(runNativeProgram(program,"scram_finish",{s:words(s),input:words(pack(server)),n:BigInt(server.length)}));
}
const hmac=(key,data)=>createHmac("sha256",key).update(data).digest(),hash=data=>createHash("sha256").update(data).digest();
function oracle({user="user",nonce="client-nonce",serverNonce=nonce+"server",salt=Buffer.from("salt"),iterations=2,password="pencil",channelType="",channel=Buffer.alloc(0),flag=0,extensions=""}={}){
  user=Buffer.from(user).toString("utf8");const escaped=user.replaceAll("=","=3D").replaceAll(",","=2C"),header=flag===2?`p=${channelType},,`:flag===1?"y,,":"n,,",
    bare=`n=${escaped},r=${nonce}`,server=`r=${serverNonce},s=${salt.toString("base64")},i=${iterations}${extensions}`,
    final=`c=${Buffer.concat([Buffer.from(header),channel]).toString("base64")},r=${serverNonce}`,
    auth=Buffer.from(bare+","+server+","+final),salted=pbkdf2Sync(Buffer.from(password),salt,iterations,32,"sha256"),
    key=hmac(salted,"Client Key"),signature=hmac(hash(key),auth),proof=Buffer.from(key.map((b,i)=>b^signature[i])),
    verifier=hmac(hmac(salted,"Server Key"),auth);
  return {first:header+bare,server,final:final+",p="+proof.toString("base64"),verifier,serverFinal:"v="+verifier.toString("base64")};
}
function checkPublished(s,expected){assert.equal(stateCode(s),1);assert.equal(s.readUInt32LE(12),2);
  assert.equal(message(s).toString(),expected.final);assert.deepEqual(s.subarray(928,960),expected.verifier);
  const start=s.readUInt32LE(4),end=start+s.readUInt32LE(8),metadata=new Set([0,1,2,3,256,257]);
  for(let i=0;i<s.length;i++)if(!(i>=start&&i<end)&&!(i>=928&&i<960)&&!metadata.has(Math.floor(i/4)))assert.equal(s[i],0,`retained secret/scratch byte ${i}`);
}
function checkAuthenticated(s){assert.equal(stateCode(s),1);assert.equal(s.readUInt32LE(12),3);
  for(let i=0;i<s.length;i++)if(i!==0&&i!==12)assert.equal(s[i],0,`authenticated scratch byte ${i}`);
}
test("GS SCRAM model and native code share the same complete state transitions",{skip:!linux},()=>{
  const options={user:"u,=ser",nonce:"model-nonce",salt:Buffer.from([0,1,2,3,255]),iterations:2,password:Buffer.from("p\0word"),capacity:512},expected=oracle(options);
  const first=begun(options),model=begun({...options,model:true});assert.deepEqual(first,model);assert.equal(message(first).toString(),expected.first);
  const next=continued(first,expected.server,options.password),nextModel=continued(model,expected.server,options.password,{model:true});
  assert.deepEqual(next,nextModel);checkPublished(next,expected);
  const done=finished(next,expected.serverFinal),doneModel=finished(nextModel,expected.serverFinal,{model:true});assert.deepEqual(done,doneModel);checkAuthenticated(done);
});
test("standalone GS SCRAM reproduces every byte of RFC 7677 section 3",{skip:!linux},()=>{
  const nonce="rOprNGfwEbeRWgbNEkqO",first=begun({nonce}),server="r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0,s=W22ZaJ0SNY7soEsUEjb6gQ==,i=4096";
  assert.equal(message(first).toString(),"n,,n=user,r="+nonce);
  const next=continued(first,server),final="c=biws,r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0,p=dHzbZapWIk4jUhN+Ute9ytag9zjfMHgsqmmiz7AndVQ=",
    serverFinal="v=6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4=";
  checkPublished(next,{final,verifier:Buffer.from(serverFinal.slice(2),"base64")});checkAuthenticated(finished(next,serverFinal));
});
test("SCRAM and SCRAM-PLUS match an independent transcript oracle across binary inputs and TLS bindings",{skip:!linux},()=>{
  let count=0;
  for(const size of [0,1,2,3,4,31,32,55,56,63,64,65,129])for(const flag of [0,1,2]){
    const opts={user:size%2?"\u0418\u0432\u0430\u043d,=\ud83c\udf0d":"",nonce:"n"+"X".repeat(size),serverNonce:"n"+"X".repeat(size)+"server!",salt:pattern(size),
      password:pattern(size+1),iterations:1+size%7,flag,channelType:flag===2?"tls-server-end-point":"",channel:flag===2?pattern(size+1):Buffer.alloc(0),
      extensions:size%2?",x=first=second,z=\u4e2d\u6587":""},expected=oracle(opts),s=begun(opts);
    assert.equal(message(s).toString(),expected.first);const next=continued(s,expected.server,opts.password);checkPublished(next,expected);
    checkAuthenticated(finished(next,expected.serverFinal+",x=optional"));count++;
  }
  console.log("independent complete SCRAM exchanges",count);
});
test("GS SCRAM validates prepared UTF-8 usernames, nonce characters and binding mode geometry",{skip:!linux},()=>{
  for(const user of [Buffer.from([0]),Buffer.from([0x80]),Buffer.from([0xc0,0x80]),Buffer.from([0xe0,0x9f,0x80]),Buffer.from([0xed,0xa0,0x80]),
    Buffer.from([0xf0,0x80,0x80,0x80]),Buffer.from([0xf4,0x90,0x80,0x80]),Buffer.from([0xf5,0x80,0x80,0x80]),Buffer.from([0xe2,0x82])])cleanFailure(begun({user}),2);
  for(const nonce of ["","comma,nonce","white space","tab\t","newline\n",Buffer.from([127]),Buffer.from([255])])cleanFailure(begun({nonce}),2);
  for(const options of [{flag:0,channel:Buffer.from("x")},{flag:1,channelType:"tls-exporter"},{flag:2},{flag:2,channelType:"tls,invalid",channel:pattern(32)},
    {flag:2,channelType:"tls=invalid",channel:pattern(32)},{flag:2,channelType:"tls-exporter",channel:Buffer.alloc(0)}])cleanFailure(begun(options),2);
  for(const user of ["\u0080","\u0800","\ud7ff","\ue000","\uffff","\ud800\udc00","\udbff\udfff","=,,="]){const s=begun({user});assert.equal(stateCode(s),1,user);}
});
test("GS rejects ambiguous SCRAM server attributes, malformed base64 and noncanonical iteration counts",{skip:!linux},()=>{
  const s=begun(),prefix="r=client-nonceserver,s=c2FsdA==,i=2";
  const invalid=["",",",prefix+",",prefix+",x=",prefix+",x=a,x=b",prefix+",r=duplicate",prefix+",m=unsupported",
    "m=required,"+prefix,"s=c2FsdA==,r=client-nonceserver,i=2","r=client-nonceserver,i=2,s=c2FsdA==",
    "r=client-nonceserver,s=c2FsdA==","rr=client-nonceserver,s=c2FsdA==,i=2",prefix+",1=a",prefix+",x=\0",
    ...["0","00","01","-1","+1"," 2","2 ","4294967296","9999999999999999999999999999","2x"].map(i=>`r=client-nonceserver,s=c2FsdA==,i=${i}`),
    ...["A","AA","AAA","AA=A","Zh==","Zm9=","AA-_","AA+/=","Zg==\n","Z g=="].map(salt=>`r=client-nonceserver,s=${salt},i=2`)];
  for(const server of invalid){const r=continued(s,server);assert.equal(stateCode(r),2,JSON.stringify(server));cleanFailure(r,2);}
  const bad=Buffer.concat([Buffer.from(prefix+",x="),Buffer.from([0xc0,0x80])]);cleanFailure(continued(s,bad),2);
});
test("server nonce must strictly extend the exact client nonce and iteration budget is caller-owned",{skip:!linux},()=>{
  const s=begun();for(const nonce of ["client-nonce","client","othernonce","client-nonceserver space","client-nonceserver\t"])
    cleanFailure(continued(s,`r=${nonce},s=c2FsdA==,i=2`),5);
  cleanFailure(continued(s,"r=client-nonceserver,s=c2FsdA==,i=4096","pencil",{limit:4095}),6);
  cleanFailure(continued(s,"r=client-nonceserver,s=c2FsdA==,i=4294967295","pencil",{limit:4096}),6);
  cleanFailure(continued(s,"r=client-nonceserver,s=c2FsdA==,i=0004096"),2);
  const expected=oracle({iterations:4});checkPublished(continued(s,expected.server,"pencil",{limit:4}),expected);
});
test("GS checks all 32 server signature bytes, scrubs errors and never authenticates on client proof alone",{skip:!linux},()=>{
  const expected=oracle(),s=continued(begun(),expected.server);checkPublished(s,expected);
  for(let i=0;i<32;i++){const wrong=Buffer.from(expected.verifier);wrong[i]^=1;cleanFailure(finished(s,"v="+wrong.toString("base64")),8);}
  cleanFailure(finished(s,"e=invalid-proof"),7);
  for(const text of ["v=",expected.serverFinal+",v="+expected.verifier.toString("base64"),expected.serverFinal+",e=other",
    "e=invalid-proof,v="+expected.verifier.toString("base64"),expected.serverFinal+",m=unknown",expected.serverFinal+",x=a,x=b",
    "x=optional,"+expected.serverFinal,expected.serverFinal.slice(0,-1),expected.serverFinal+"=",expected.serverFinal+",",
    "v="+expected.verifier.toString("base64").slice(0,-2)+"B="])cleanFailure(finished(s,text),2);
  checkAuthenticated(finished(s,expected.serverFinal));
});
test("SCRAM state transitions reject reuse, out-of-order operations and corrupted session metadata",{skip:!linux},()=>{
  const expected=oracle(),fresh=begun(),next=continued(fresh,expected.server),done=finished(next,expected.serverFinal);
  cleanFailure(finished(fresh,expected.serverFinal),4);cleanFailure(continued(next,expected.server),4);cleanFailure(finished(done,expected.serverFinal),4);
  for(const at of [256,257,258,259,260,261,262,263,264]){const broken=Buffer.from(fresh);broken.writeUInt32LE(0xffffffff,4*at);cleanFailure(continued(broken,expected.server),4);}
  cleanFailure(finished(Buffer.alloc(288*4),expected.serverFinal),4);
});
test("SCRAM output capacity is checked before publication and all failure extents are scrubbed",{skip:!linux},()=>{
  for(const capacity of [0,1,3,287,288]){const r=begun({capacity});if(capacity)cleanFailure(r,3);else assert.equal(r.length,0);}
  const s=begun({capacity:310});assert.equal(stateCode(s),1);cleanFailure(continued(s,oracle().server),3);
  const first=begun(),expected=oracle(),next=continued(first,expected.server),raw=pack(expected.server);
  const invalid=native("scram_continue",[first,pack("pencil"),raw],[6,raw.length+1,10]);cleanFailure(invalid,2);
  const final=pack(expected.serverFinal);cleanFailure(native("scram_finish",[next,final],[final.length+1]),2);
});
test("scalar-only SCRAM produces the same RFC transcript and full state as accelerated execution",{skip:!linux},()=>{
  const options={user:"scalar,=",nonce:"scalar-nonce",salt:pattern(60),iterations:13,password:pattern(131),flag:2,channelType:"tls-exporter",channel:pattern(33)},expected=oracle(options);
  const first=begun(options),scalarFirst=begun({...options,mode:"scalar"});assert.deepEqual(first,scalarFirst);
  const next=continued(first,expected.server,options.password),scalarNext=continued(scalarFirst,expected.server,options.password,{mode:"scalar"});assert.deepEqual(next,scalarNext);
  assert.deepEqual(finished(next,expected.serverFinal),finished(scalarNext,expected.serverFinal,{mode:"scalar"}));
});
test("standalone SCRAM transport rejects truncated input and manifests have no host-runtime dependencies",{skip:!linux},()=>{
  const inputs={scram_begin:frame([Buffer.alloc(4096),pack("user"),pack("nonce"),Buffer.alloc(0),Buffer.alloc(0)],[4,5,0,0,0]),
    scram_continue:frame([begun(),pack("pencil"),pack(oracle().server)],[6,oracle().server.length,100]),
    scram_finish:frame([continued(begun(),oracle().server),pack(oracle().serverFinal)],[oracle().serverFinal.length])};
  for(const [name,input] of Object.entries(inputs)){
    for(const data of [Buffer.alloc(0),input.subarray(0,7),input.subarray(0,-1)]){const r=launch(name,data);assert.equal(r.status,2);assert.equal(r.stdout.length,0);}
    const a=artifact(name);for(const field of ["interpreter","dynamicLinker","libc"])assert.equal(a.manifest.runtime[field],false);
  }
});
test("windowed SCRAM consumes only the borrowed payload and preserves exact standalone results",{skip:!linux},()=>{
  const expected=oracle(),first=begun(),password=Buffer.from("pencil"),server=Buffer.from(expected.server),
    canonical=continued(first,server),final=Buffer.from(expected.serverFinal),done=finished(canonical,final);
  for(let base=0;base<16;base++){
    const input=Buffer.concat([Buffer.alloc(base,255),server,Buffer.from([0,255,128])]),
      next=native("scram_continue_range",[first,pack(password),pack(input)],[password.length,base,server.length,10]);
    assert.deepEqual(next,canonical,`server window ${base}`);
    const ending=Buffer.concat([Buffer.alloc(base,255),final,Buffer.from([0,255,128])]);
    assert.deepEqual(native("scram_finish_range",[next,pack(ending)],[base,final.length]),done,`final window ${base}`);
  }
  for(const [base,n] of [[4294967295,1],[1,4294967295],[1000,1],[0,server.length+5]])
    cleanFailure(native("scram_continue_range",[first,pack(password),pack(server)],[password.length,base,n,10]),2);
  for(const [base,n] of [[4294967295,1],[1,4294967295],[1000,1],[0,final.length+5]])
    cleanFailure(native("scram_finish_range",[canonical,pack(final)],[base,n]),2);
  cleanFailure(bytes(runNativeProgram(program,"scram_continue_range",{s:words(first),password:words(pack(password)),passwordBytes:6n,
    input:words(pack(server)),base:-1n,n:BigInt(server.length),maxIterations:10n})),2);
});
test("SCRAM public functions prove preservation of the caller-owned state extent",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});try{const r=await verifier.checkProgram(program);
    for(const name of ["scram_header","scram_magic","scram_fail","scram_begin","scram_continue","scram_finish"])
      assert.equal(r.functions.find(f=>f.name===name)?.status,"proven",name);
  }finally{await verifier.close();}
});

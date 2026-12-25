import test from "node:test";
import assert from "node:assert/strict";
import {pbkdf2Sync,createHmac,createHash} from "node:crypto";
import {runNativeProgram} from "../src/native-language.mjs";
import {readScramExampleProgram,compileScramWasm,scramDomains} from "../scripts/legacy-archive/build-native-scram.mjs";

const program=readScramExampleProgram(),artifact=compileScramWasm(program),module=new WebAssembly.Module(artifact.bytes);
const pattern=n=>Buffer.from(Array.from({length:n},(_,i)=>(i*137+n*19+43)&255));
function packed(data){const b=Buffer.from(data),out=Buffer.alloc(Math.ceil(b.length/4)*4,0xa5);b.copy(out);return out;}
const words=b=>Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(i*4)));
function bytes(values){const out=Buffer.alloc(values.length*4);values.forEach((v,i)=>out.writeUInt32LE(Number(v),i*4));return out;}
const message=s=>s.subarray(s.readUInt32LE(4),s.readUInt32LE(4)+s.readUInt32LE(8));
function engine(){
  const memory=new WebAssembly.Memory({initial:8}),instance=new WebAssembly.Instance(module,{env:{memory}}).exports;
  function invoke(name,regions,scalars,{base=128,model=false}={}){
    const all=new Uint8Array(memory.buffer);all.fill(0x77);const positions=regions.map((_,i)=>i===0?base:65536*i);
    regions.forEach((data,i)=>all.set(data,positions[i]));const before=Buffer.from(all),args=regions.flatMap((data,i)=>[data.length/4,positions[i]]);
    instance[name](...args,...scalars.map(BigInt));
    const out=Buffer.from(all.subarray(base,base+regions[0].length));
    assert.deepEqual(Buffer.from(all.subarray(0,base)),before.subarray(0,base));
    assert.deepEqual(Buffer.from(all.subarray(base+regions[0].length)),before.subarray(base+regions[0].length));
    if(model){let ri=0,si=0;const named={};for(const p of program.functions.find(f=>f.name===name).parameters)
      named[p.name]=p.type==="ints"?words(regions[ri++]):BigInt(scalars[si++]);
      assert.deepEqual(out,bytes(runNativeProgram(program,name,named)),name);
    }
    return out;
  }
  return {memory,instance,invoke};
}
function failed(s,status){assert.equal(s.readUInt32LE(),status);assert.equal(s.readUInt32LE(12),4);
  for(let i=0;i<s.length;i++)if(i!==0&&i!==12)assert.equal(s[i],0,`failure byte ${i}`);
}
function complete(s,phase){assert.equal(s.readUInt32LE(),1);assert.equal(s.readUInt32LE(12),phase);
  for(let i=0;i<s.length;i++)if(i!==0&&i!==12)assert.equal(s[i],0,`completion byte ${i}`);
}
const hmac=(key,data)=>createHmac("sha256",key).update(data).digest();
function oracle({user="user",nonce="client-nonce",password="pencil",salt=Buffer.from("salt"),iterations=2,channel=Buffer.alloc(0),flag=0}={}){
  const bare="n="+user.replaceAll("=","=3D").replaceAll(",","=2C")+",r="+nonce,
    header=flag===2?"p=tls-server-end-point,,":flag===1?"y,,":"n,,",
    server=`r=${nonce}server,s=${salt.toString("base64")},i=${iterations}`,
    final=`c=${Buffer.concat([Buffer.from(header),channel]).toString("base64")},r=${nonce}server`,
    transcript=Buffer.from(bare+","+server+","+final),salted=pbkdf2Sync(Buffer.from(password),salt,iterations,32,"sha256"),
    key=hmac(salted,"Client Key"),signature=hmac(createHash("sha256").update(key).digest(),transcript),
    proof=Buffer.from(key.map((v,i)=>v^signature[i])),verifier=hmac(hmac(salted,"Server Key"),transcript);
  return {first:header+bare,server,final:final+",p="+proof.toString("base64"),serverFinal:"v="+verifier.toString("base64")};
}
function pg(method,payload=""){const b=Buffer.from(payload),out=Buffer.alloc(9+b.length);out[0]=82;out.writeUInt32BE(8+b.length,1);out.writeUInt32BE(method,5);b.copy(out,9);return out;}
test("a single deterministic portable GS module exports all authentication entries and imports memory only",()=>{
  assert.equal(WebAssembly.validate(artifact.bytes),true);assert.deepEqual(compileScramWasm(program),artifact);
  assert.deepEqual(WebAssembly.Module.imports(module),[{module:"env",name:"memory",kind:"memory"}]);
  assert.deepEqual(WebAssembly.Module.exports(module).map(v=>v.name),Object.keys(scramDomains));
  assert.equal(artifact.manifest.sha256,createHash("sha256").update(artifact.bytes).digest("hex"));
});
test("portable PBKDF2 agrees with the independent oracle over boundary lengths and leaves borrowed regions unchanged",()=>{
  const {invoke}=engine();let cases=0;
  for(const size of [0,1,3,4,31,32,63,64,65,129])for(const saltSize of [0,1,51,52,55,56,59,60,65]){
    const password=pattern(size),salt=pattern(saltSize),length=1+(size+saltSize)%97,iterations=1+size%5,
      capacity=224+Math.ceil(length/4)+Math.ceil(size/4)+Math.ceil(saltSize/4)+1,
      out=invoke("pbkdf2_sha256",[Buffer.alloc(capacity*4,0xa5),packed(password),packed(salt)],[size,saltSize,iterations,length],
        {base:cases%2?512:128,model:cases<2});
    assert.equal(out.readUInt32LE(),1);assert.deepEqual(message(out),pbkdf2Sync(password,salt,iterations,length,"sha256"));
    assert.ok(out.subarray(12,896).every(v=>v===0));assert.ok(out.subarray(896+length).every(v=>v===0));cases++;
  }
  const password=Buffer.from("pencil"),salt=Buffer.from("W22ZaJ0SNY7soEsUEjb6gQ==","base64"),
    state=Buffer.alloc((224+8+2+4+1)*4),out=invoke("pbkdf2_sha256",[state,packed(password),packed(salt)],[password.length,salt.length,4096,32]);
  assert.deepEqual(message(out),pbkdf2Sync(password,salt,4096,32,"sha256"));console.log("portable PBKDF2 oracle cases",cases+1);
});
test("portable SCRAM reproduces RFC 7677 without importing host cryptography",()=>{
  const {invoke}=engine(),user=Buffer.from("user"),nonce=Buffer.from("rOprNGfwEbeRWgbNEkqO"),password=Buffer.from("pencil"),
    challenge=Buffer.from("r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0,s=W22ZaJ0SNY7soEsUEjb6gQ==,i=4096"),
    expected="c=biws,r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0,p=dHzbZapWIk4jUhN+Ute9ytag9zjfMHgsqmmiz7AndVQ=",
    final=Buffer.from("v=6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4=");
  let s=invoke("scram_begin",[Buffer.alloc(4096),packed(user),packed(nonce),Buffer.alloc(0),Buffer.alloc(0)],[4,nonce.length,0,0,0],{model:true});
  assert.equal(message(s).toString(),"n,,n=user,r="+nonce);
  s=invoke("scram_continue",[s,packed(password),packed(challenge)],[password.length,challenge.length,4096]);assert.equal(message(s).toString(),expected);
  const done=invoke("scram_finish",[s,packed(final)],[final.length],{model:true});complete(done,3);
});
test("relocatable portable SCRAM supports PLUS, exact borrowed windows and independent interleaved sessions",()=>{
  const {invoke}=engine(),sessions=[];
  for(let i=0;i<6;i++){
    const flag=i%3,channel=flag===2?pattern(31+i):Buffer.alloc(0),user="\u0418\u0432\u0430\u043d,="+i,nonce="window"+i,password=pattern(65+i),
      opts={user,nonce,password,channel,flag,salt:pattern(51+i),iterations:3},expected=oracle(opts),type=Buffer.from(flag===2?"tls-server-end-point":""),
      u=Buffer.from(user),r=Buffer.from(nonce),s=invoke("scram_begin",[Buffer.alloc(4096,0xa5),packed(u),packed(r),packed(type),packed(channel)],
        [u.length,r.length,type.length,channel.length,flag],{base:1024});
    assert.equal(message(s).toString(),expected.first);sessions.push({s,expected,password,base:i+1});
  }
  for(const session of sessions.toReversed()){
    const {base,password,expected}=session,server=Buffer.from(expected.server),window=Buffer.concat([Buffer.alloc(base,255),server,Buffer.from([0,255])]);
    session.s=invoke("scram_continue_range",[session.s,packed(password),packed(window)],[password.length,base,server.length,3]);
    assert.equal(message(session.s).toString(),expected.final);
  }
  for(const {s,expected,base} of sessions){const final=Buffer.from(expected.serverFinal),window=Buffer.concat([Buffer.alloc(base,255),final,Buffer.from([0,255])]);
    complete(invoke("scram_finish_range",[s,packed(window)],[base,final.length]),3);
    const wrong=Buffer.from(expected.serverFinal.slice(2),"base64");wrong[31]^=1;const bad=Buffer.from("v="+wrong.toString("base64"));
    failed(invoke("scram_finish",[s,packed(bad)],[bad.length]),8);
  }
});
test("portable PostgreSQL composition and GS application share the exact authenticated state transitions",()=>{
  const {invoke}=engine();
  for(const flag of [0,2]){
    const channel=flag?pattern(32):Buffer.alloc(0),opts={flag,channel},expected=oracle(opts),user=Buffer.from("user"),nonce=Buffer.from("client-nonce"),
      password=Buffer.from("pencil"),type=Buffer.from(flag?"tls-server-end-point":""),frames=[pg(10,"SCRAM-SHA-256-PLUS\0SCRAM-SHA-256\0\0"),
        pg(11,expected.server),pg(12,expected.serverFinal),pg(0)];
    let a=Buffer.alloc(4096),b=Buffer.alloc(4096),example=Buffer.alloc(4096);
    for(let i=0;i<frames.length;i++){
      const input=frames[i],base=127+i,window=Buffer.concat([Buffer.alloc(base,255),input,Buffer.from([0,255])]),
        common=[packed(user),packed(nonce),packed(type),packed(channel),packed(password)],scalars=[user.length,nonce.length,type.length,channel.length,password.length,4096,flag];
      a=invoke("pg_scram_step",[a,packed(input),...common],[input.length,...scalars]);
      b=invoke("pg_scram_step_range",[b,packed(window),...common],[base,input.length,...scalars]);assert.deepEqual(b,a);
      example=invoke("native_scram_login",[example,packed(window),packed(user),packed(password),packed(nonce),packed(channel)],
        [base,input.length,user.length,password.length,nonce.length,channel.length,4096,flag]);assert.deepEqual(example,a);
      assert.equal(a.readUInt32LE(),1);assert.equal(a.readUInt32LE(12),[1,2,3,5][i]);
      if(i===1)assert.deepEqual(message(a).subarray(5),Buffer.from(expected.final));
    }
    complete(a,5);
  }
});
test("portable entry admission traps aliases, arithmetic-invalid scalars and out-of-bounds memory before changing state",()=>{
  const {memory,instance,invoke}=engine(),all=new Uint8Array(memory.buffer);all.fill(0x66);const before=Buffer.from(all);
  for(const args of [
    [256,128,2,128,1,131072,8n,4n,2n,32n],
    [256,128,2,132,1,131072,8n,4n,2n,32n],
    [256,memory.buffer.byteLength-4,2,65536,1,131072,8n,4n,2n,32n],
    [256,128,2,0xfffffffc,1,131072,8n,4n,2n,32n],
    [256,128,2,65536,1,131072,8n,4n,0n,32n],
    [256,128,2,65536,1,131072,9007199254740992n,4n,2n,32n]
  ]){
    assert.throws(()=>instance.pbkdf2_sha256(...args),WebAssembly.RuntimeError);assert.deepEqual(Buffer.from(all),before);
  }
  const invalid=invoke("pbkdf2_sha256",[Buffer.alloc(1024,0xa5),packed("p"),packed("s")],[5,1,2,32]);
  assert.equal(invalid.readUInt32LE(),2);assert.ok(invalid.subarray(4).every(v=>v===0));
  const first=invoke("scram_begin",[Buffer.alloc(4096,0xa5),packed("user"),packed("nonce"),Buffer.alloc(0),Buffer.alloc(0)],[4,5,0,0,0]);
  failed(invoke("scram_continue_range",[first,packed("pencil"),packed("x")],[6,4294967295,1,4096]),2);
});

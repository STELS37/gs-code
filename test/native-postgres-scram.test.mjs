import test,{after} from "node:test";
import assert from "node:assert/strict";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
import {createHash,createHmac,pbkdf2Sync} from "node:crypto";
import {runNativeProgram} from "../src/native-language.mjs";
import {createNativeVerifier} from "../src/native-proof.mjs";
import {readPostgresScramProgram,readScramExampleProgram,compileScramEntry} from "../scripts/legacy-archive/build-native-scram.mjs";
import {compilePostgresTarget} from "../scripts/legacy-archive/build-native-postgres.mjs";

const linux=process.platform==="linux"&&process.arch==="x64",program=readPostgresScramProgram();
let directory;const binaries=new Map();after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
function pack(value){const b=Buffer.from(value),p=Buffer.alloc(Math.ceil(b.length/4)*4,0xa5);b.copy(p);return p;}
const words=b=>Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(4*i)));
function bytes(value){const b=Buffer.alloc(value.length*4);value.forEach((v,i)=>b.writeUInt32LE(Number(v),4*i));return b;}
function frame(regions,scalars){const h=Buffer.alloc(8*(regions.length+scalars.length));regions.forEach((b,i)=>h.writeBigUInt64LE(BigInt(b.length/4),8*i));
  scalars.forEach((v,i)=>h.writeBigInt64LE(BigInt(v),8*(regions.length+i)));return Buffer.concat([h,...regions]);}
function executable(mode){if(binaries.has(mode))return binaries.get(mode);directory??=mkdtempSync(join(tmpdir(),"gs-pg-scram-"));
  const a=compileScramEntry(program,"pg_scram_step",{cryptoAcceleration:mode}),file=join(directory,mode);writeFileSync(file,a.image,{mode:0o700});binaries.set(mode,file);return file;}
function pg(type,body){const h=Buffer.alloc(5);h[0]=type.charCodeAt(0);h.writeUInt32BE(body.length+4,1);return Buffer.concat([h,body]);}
function auth(method,payload=""){const m=Buffer.alloc(4);m.writeUInt32BE(method);return pg("R",Buffer.concat([m,Buffer.from(payload)]));}
const offered=(names=["SCRAM-SHA-256"])=>auth(10,names.map(s=>s+"\0").join("")+"\0");
const message=s=>s.subarray(s.readUInt32LE(4),s.readUInt32LE(4)+s.readUInt32LE(8));
function failure(s,code){assert.equal(s.readUInt32LE(),code);assert.equal(s.readUInt32LE(12),4);
  for(let i=0;i<s.length;i++)if(i!==0&&i!==12)assert.equal(s[i],0,`failure byte ${i}`);}
function step(s,input,{user="user",nonce="client-nonce",channelType="",channel=Buffer.alloc(0),password="pencil",bindingMode=0,maxIterations=4096,model=false,mode="auto",n=input.length}={}){
  const u=Buffer.from(user),r=Buffer.from(nonce),t=Buffer.from(channelType),c=Buffer.from(channel),p=Buffer.from(password),
    regions=[s,pack(input),pack(u),pack(r),pack(t),pack(c),pack(p)],scalars=[n,u.length,r.length,t.length,c.length,p.length,maxIterations,bindingMode];
  if(model)return bytes(runNativeProgram(program,"pg_scram_step",{s:words(s),input:words(regions[1]),n:BigInt(n),user:words(regions[2]),userBytes:BigInt(u.length),
    nonce:words(regions[3]),nonceBytes:BigInt(r.length),channelType:words(regions[4]),typeBytes:BigInt(t.length),channel:words(regions[5]),channelBytes:BigInt(c.length),
    password:words(regions[6]),passwordBytes:BigInt(p.length),maxIterations:BigInt(maxIterations),bindingMode:BigInt(bindingMode)}));
  const result=spawnSync(executable(mode),[],{input:frame(regions,scalars),env:{PATH:""},timeout:10000,maxBuffer:1024*1024});
  assert.equal(result.status,0,result.error?.message??result.stderr.toString());assert.equal(result.stdout.length,s.length);return result.stdout;
}
function initial(flag=0,{user="user",nonce="client-nonce",channelType="tls-server-end-point"}={}){
  const bare="n="+user.replaceAll("=","=3D").replaceAll(",","=2C")+",r="+nonce,
    first=(flag===2?`p=${channelType},,`:flag===1?"y,,":"n,,")+bare,
    mechanism=flag===2?"SCRAM-SHA-256-PLUS":"SCRAM-SHA-256",len=Buffer.alloc(4);len.writeInt32BE(Buffer.byteLength(first));
  return {bare,first,wire:pg("p",Buffer.concat([Buffer.from(mechanism+"\0"),len,Buffer.from(first)]))};
}
function oracle(flag=0,options={}){
  const {nonce="client-nonce",password="pencil",channel=Buffer.alloc(0)}=options,first=initial(flag,options),
    server=`r=${nonce}server,s=AAECA/8=,i=2`,end=`c=${Buffer.concat([Buffer.from(first.first.slice(0,first.first.length-first.bare.length)),channel]).toString("base64")},r=${nonce}server`,
    transcript=Buffer.from(first.bare+","+server+","+end),salted=pbkdf2Sync(Buffer.from(password),Buffer.from([0,1,2,3,255]),2,32,"sha256"),
    mac=(key,data)=>createHmac("sha256",key).update(data).digest(),key=mac(salted,"Client Key"),signature=mac(createHash("sha256").update(key).digest(),transcript),
    proof=Buffer.from(key.map((b,i)=>b^signature[i])),verifier=mac(mac(salted,"Server Key"),transcript);
  return {...first,server,proof:pg("p",Buffer.from(end+",p="+proof.toString("base64"))),final:"v="+verifier.toString("base64")};
}
const fresh=()=>Buffer.alloc(4096);
test("native PostgreSQL authentication owns mechanism selection and exact wire framing",{skip:!linux},()=>{
  const options={user:"\u0418\u0432\u0430\u043d,=",nonce:"n!#",password:"pass\0word"};
  for(const flag of [0,1,2]){
    const opts={...options,...(flag?{bindingMode:1,channelType:"tls-server-end-point",channel:Buffer.from([0,1,2,3,4])}:{})},
      expected=oracle(flag,{...opts,channel:flag===2?opts.channel:Buffer.alloc(0)}),names=flag===2?["UNKNOWN","SCRAM-SHA-256","SCRAM-SHA-256-PLUS"]:["SCRAM-SHA-256"],
      first=step(fresh(),offered(names),opts);assert.equal(first.readUInt32LE(),1);assert.deepEqual(message(first),expected.wire);
    assert.deepEqual(first,step(fresh(),offered(names),{...opts,model:true}));
    const proof=step(first,auth(11,expected.server),opts);assert.equal(proof.readUInt32LE(),1);assert.equal(proof.readUInt32LE(12),2);assert.deepEqual(message(proof),expected.proof);
    assert.deepEqual(proof,step(first,auth(11,expected.server),{...opts,model:true}));
    const verified=step(proof,auth(12,expected.final),opts);assert.equal(verified.readUInt32LE(),1);assert.equal(verified.readUInt32LE(12),3);assert.equal(message(verified).length,0);
    const done=step(verified,auth(0),opts);assert.equal(done.readUInt32LE(),1);assert.equal(done.readUInt32LE(12),5);
    for(let i=0;i<done.length;i++)if(i!==0&&i!==12)assert.equal(done[i],0);
  }
});
test("PostgreSQL channel binding is selected by the caller without silently downgrading required PLUS",{skip:!linux},()=>{
  const bound={channelType:"tls-server-end-point",channel:Buffer.alloc(32,17)},both=["SCRAM-SHA-256-PLUS","SCRAM-SHA-256"];
  for(const [names,options,flag] of [[both,{},0],[both,{bindingMode:1},0],[both,{...bound,bindingMode:1},2],
    [both,{...bound,bindingMode:2},2],[["SCRAM-SHA-256"],{...bound,bindingMode:1},1],[["SCRAM-SHA-256-PLUS"],{...bound,bindingMode:1},2]]){
    assert.deepEqual(message(step(fresh(),offered(names),options)),initial(flag).wire);
  }
  for(const [names,options] of [[both,{bindingMode:2}],[["SCRAM-SHA-256"],{...bound,bindingMode:2}],[["SCRAM-SHA-256-PLUS"],{}],[[],{}],[["UNKNOWN"],{}]])
    failure(step(fresh(),offered(names),options),9);
  for(const options of [{bindingMode:1,channel:bound.channel},{bindingMode:1,channelType:bound.channelType},
    {bindingMode:2,channelType:"tls-exporter",channel:bound.channel}])failure(step(fresh(),offered(both),options),2);
});
test("PostgreSQL SCRAM parses bounded SASL mechanism lists and rejects malformed envelopes",{skip:!linux},()=>{
  const proper=offered();
  for(const input of [Buffer.alloc(0),proper.subarray(0,4),proper.subarray(0,-1),Buffer.concat([proper,Buffer.from([0])]),pg("S",Buffer.alloc(4)),
    auth(10,"SCRAM-SHA-256\0"),auth(10,"SCRAM-SHA-256\0\0x"),auth(10,"scram-sha-256\0\0"),auth(10,"BAD NAME\0\0"),
    auth(10,"A".repeat(21)+"\0SCRAM-SHA-256\0\0"),auth(10,Buffer.from([0xff,0,0])),auth(0,"x")])failure(step(fresh(),input),2);
  for(const names of [["A".repeat(20),"SCRAM-SHA-256"],["SCRAM-SHA-256","SCRAM-SHA-256"],["X_2","SCRAM-SHA-256"]])
    assert.deepEqual(message(step(fresh(),offered(names))),initial().wire);
  failure(step(fresh(),proper,{n:pack(proper).length+1}),2);failure(step(fresh(),auth(3)),9);
});
test("AuthenticationOk cannot bypass server proof verification or resurrect failed sessions",{skip:!linux},()=>{
  const expected=oracle(),zero=fresh(),first=step(zero,offered()),proof=step(first,auth(11,expected.server)),verified=step(proof,auth(12,expected.final)),done=step(verified,auth(0));
  for(const s of [zero,first,proof,done])failure(step(s,auth(0)),4);
  for(const s of [first,proof,verified,done])failure(step(s,offered()),4);
  failure(step(zero,auth(11,expected.server)),4);failure(step(first,auth(12,expected.final)),4);failure(step(verified,auth(12,expected.final)),4);
  const wrong=Buffer.from(expected.final.slice(2),"base64");wrong[0]^=1;const failed=step(proof,auth(12,"v="+wrong.toString("base64")));failure(failed,8);failure(step(failed,auth(0)),4);
  for(const s of [zero,first,proof,verified])failure(step(s,pg("E",Buffer.from("SFATAL\0C28P01\0Merror\0\0"))),7);
  const reset=bytes(runNativeProgram(program,"pg_scram_reset",{s:words(done)}));assert.equal(reset.readUInt32LE(),1);assert.equal(reset.readUInt32LE(12),0);
  assert.deepEqual(step(reset,offered()),first);
});
test("composed GS PostgreSQL authentication agrees across accelerated and scalar kernels",{skip:!linux},()=>{
  const options={bindingMode:2,channelType:"tls-server-end-point",channel:Buffer.alloc(32,123),password:"long".repeat(40)},expected=oracle(2,options);
  let a=fresh(),b=fresh();for(const input of [offered(["SCRAM-SHA-256-PLUS"]),auth(11,expected.server),auth(12,expected.final),auth(0)]){
    a=step(a,input,options);b=step(b,input,{...options,mode:"scalar"});assert.deepEqual(a,b);assert.equal(a.readUInt32LE(),1);
  }
});
test("GS application example performs plain and channel-bound PostgreSQL login without a host authentication adapter",{skip:!linux},()=>{
  const example=readScramExampleProgram(),built=compileScramEntry(example,"native_scram_login");
  directory??=mkdtempSync(join(tmpdir(),"gs-pg-scram-"));const file=join(directory,"example");writeFileSync(file,built.image,{mode:0o700});
  for(const flag of [0,2]){
    const user=Buffer.from("user"),password=Buffer.from("pencil"),nonce=Buffer.from("client-nonce"),channel=flag?Buffer.alloc(32,17):Buffer.alloc(0),
      expected=oracle(flag,{channel}),inputs=[offered(["SCRAM-SHA-256-PLUS","SCRAM-SHA-256"]),auth(11,expected.server),auth(12,expected.final),auth(0)];
    let s=fresh();for(let i=0;i<inputs.length;i++){
      const input=inputs[i],base=[0,1,127,128][i],window=Buffer.concat([Buffer.alloc(base,255),input,Buffer.from([0,255])]),
        r=spawnSync(file,[],{input:frame([s,pack(window),pack(user),pack(password),pack(nonce),pack(channel)],
        [base,input.length,user.length,password.length,nonce.length,channel.length,4096,flag]),env:{PATH:""},timeout:10000,maxBuffer:1024*1024});
      assert.equal(r.status,0);s=r.stdout;assert.equal(s.readUInt32LE(),1);
      assert.equal(runNativeProgram(example,"native_scram_authenticated",{s:words(s)}),i===3);
      if(i===0)assert.deepEqual(message(s),expected.wire);if(i===1)assert.deepEqual(message(s),expected.proof);
    }
  }
});
test("native streaming PostgreSQL receiver feeds authentication directly through a borrowed window",{skip:!linux},()=>{
  directory??=mkdtempSync(join(tmpdir(),"gs-pg-scram-"));const receiver=join(directory,"receiver"),range=join(directory,"range");
  writeFileSync(receiver,compilePostgresTarget("receive").image,{mode:0o700});
  writeFileSync(range,compileScramEntry(program,"pg_scram_step_range").image,{mode:0o700});
  const user=Buffer.from("user"),nonce=Buffer.from("client-nonce"),password=Buffer.from("pencil"),expected=oracle();
  function invoke(s,input,base,n){const r=spawnSync(range,[],{input:frame([s,input,pack(user),pack(nonce),Buffer.alloc(0),Buffer.alloc(0),pack(password)],
    [base,n,user.length,nonce.length,0,0,password.length,4096,0]),env:{PATH:""},timeout:10000,maxBuffer:1024*1024});
    assert.equal(r.status,0,r.stderr.toString());return r.stdout;}
  let s=fresh();for(const raw of [offered(),auth(11,expected.server),auth(12,expected.final),auth(0)]){
    let collected=Buffer.alloc(1024);const extra=pg("Z",Buffer.from("I")),chunks=[raw.subarray(0,1),raw.subarray(1,4),raw.subarray(4,-1),Buffer.concat([raw.subarray(-1),extra])];
    for(let i=0;i<chunks.length;i++){
      const chunk=chunks[i],r=spawnSync(receiver,[],{input:frame([collected,pack(chunk)],[chunk.length]),env:{PATH:""},timeout:10000,maxBuffer:1024*1024});
      assert.equal(r.status,0);collected=r.stdout;assert.equal(collected.readUInt32LE(),i===chunks.length-1?1:0);
      assert.equal(collected.readUInt32LE(12),i===chunks.length-1?1:chunk.length);
    }
    assert.equal(collected.readUInt32LE(4),128);assert.equal(collected.readUInt32LE(8),raw.length);
    const direct=step(s,raw),windowed=invoke(s,collected,collected.readUInt32LE(4),collected.readUInt32LE(8));
    assert.deepEqual(windowed,direct);s=windowed;
  }
  assert.equal(s.readUInt32LE(12),5);
  for(const [base,n] of [[4294967295,1],[1000,1],[1,2147483647]])failure(invoke(fresh(),pack(offered()),base,n),2);
});
test("PostgreSQL authentication and windowed SCRAM preserve caller-owned state extents",async()=>{
  const verifier=await createNativeVerifier({solver:"native"});try{const checked=await verifier.checkProgram(readScramExampleProgram());
    for(const name of ["pg_scram_reset","pg_scram_step","pg_scram_step_range","scram_continue_range","scram_finish_range","native_scram_login"])
      assert.equal(checked.functions.find(f=>f.name===name)?.status,"proven",name);
  }finally{await verifier.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,readdirSync,unlinkSync,symlinkSync} from "node:fs";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawnSync} from "node:child_process";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {generateKeyPairSync} from "node:crypto";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {signNativeLinuxDeployment,verifyNativeLinuxDeployment,createNativeMlDsaReleaseSigner,openNativeDeploymentStore,runNativeActiveDeployment,openNativeActiveResidentDeployment,bindNativeDeploymentPorts,nativeDeploymentStateModel} from "../src/native-deployment.mjs";
import {compileVerifiedNativeState,prepareNativeStateRequest,establishNativeState} from "../src/native-state.mjs";
const native=process.platform==="linux"&&process.arch==="x64";
function fixture(t){
  const directory=mkdtempSync(join(tmpdir(),"gs-release-store-"));t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const {privateKey,publicKey}=generateKeyPairSync("ed25519"),verification={isolate:true},channel="test/stable";
  const trust={channel,trustedPublicKeys:[publicKey],verification};
  function artifact(n,value){
    const program=compileNative("fn f()->int="+value+";"),{image}=compileNativeLinuxExecutable(program,"f",verification);
    const release={channel,revision:n},signed=signNativeLinuxDeployment(program,"f",image,{release,privateKeys:[privateKey],verification});
    return {program,name:"f",image,envelope:signed.envelope};
  }
  const open=options=>openNativeDeploymentStore(directory,{...trust,...options});
  return {directory,artifact,open,trust,privateKey};
}
const location=(directory,ref)=>join(directory,"objects",ref.hash.slice(0,2),ref.hash.slice(2));
test("native release activation publishes a single durable head and retains the monotone release floor",async t=>{
  const {directory,artifact,open}=fixture(t),store=open(),other=open(),one=artifact(1,41),two=artifact(2,42);
  assert.deepEqual(store.status(),{channel:"test/stable",generation:0,highestReleaseRevision:null,active:null});
  await assert.rejects(()=>store.current(),/no active/);
  const s1=await store.activate({...one,expectedGeneration:0});
  assert.equal(s1.active.releaseRevision,1);assert.deepEqual(other.status(),s1);
  const s2=await other.activate({...two,expectedGeneration:1});
  assert.equal(s2.generation,2);assert.equal(s2.highestReleaseRevision,2);
  assert.deepEqual(open().status(),s2);
  await assert.rejects(()=>store.activate({...one,expectedGeneration:2}),/already been activated/);
  await assert.rejects(()=>store.activate({...artifact(3,43),expectedGeneration:1}),/revision conflict/);
  const recovered=await store.recover({expectedGeneration:2,releaseRevision:1});
  assert.equal(recovered.active.releaseRevision,1);assert.equal(recovered.highestReleaseRevision,2);
  assert.equal((await open().current()).release.revision,1);
  await assert.rejects(()=>open().activate({...two,expectedGeneration:3}),/already been activated/);
  await assert.rejects(()=>open({minimumRevision:2}).current(),/revision mismatch/);
  await assert.rejects(()=>open({minimumRevision:2}).recover({expectedGeneration:3,releaseRevision:1}),/unknown or already active/);
  const next=await open().recover({expectedGeneration:3,releaseRevision:2});
  assert.equal(next.highestReleaseRevision,2);assert.equal(next.active.releaseRevision,2);
  assert.equal(readdirSync(join(directory,"commits")).filter(n=>n.endsWith(".json")).length,5);
});
test("concurrent activations use the existing journal CAS and independently verify all captured bytes",async t=>{
  const {artifact,open}=fixture(t),a=open(),b=open(),one=artifact(1,41),two=artifact(2,42);
  const results=await Promise.allSettled([a.activate({...one,expectedGeneration:0}),b.activate({...two,expectedGeneration:0})]);
  assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
  const error=results.find(x=>x.status==="rejected").reason;
  assert.match(error.message,/revision conflict/);
  const state=open().status();assert.equal(state.generation,1);
  const checked=await open().current();assert.equal(checked.release.revision,state.active.releaseRevision);
  const next=artifact(3,43),given=Buffer.from(next.image),pending=a.activate({...next,image:given,expectedGeneration:1});
  given.fill(0);next.envelope.signatures[0].sig="invalid";
  const published=await pending;assert.equal(published.active.releaseRevision,3);
  assert.equal((await open().current()).release.revision,3);
});
test("corrupt active content is detected and explicit recovery skips invalid releases without lowering the high-water mark",async t=>{
  const {directory,artifact,open}=fixture(t),store=open(),one=await store.activate({...artifact(1,41),expectedGeneration:0});
  const two=await store.activate({...artifact(2,42),expectedGeneration:1});
  const three=await store.activate({...artifact(3,43),expectedGeneration:2});
  await assert.rejects(()=>store.recoverLastVerified({expectedGeneration:3}),/already verified/);
  for(const state of [two,three]){
    const file=location(directory,state.active.image),bytes=readFileSync(file);bytes[0]^=1;writeFileSync(file,bytes);
  }
  const reopened=open();
  await assert.rejects(()=>reopened.current(),/checksum mismatch/);
  await assert.rejects(()=>reopened.recover({expectedGeneration:3,releaseRevision:2}),/checksum mismatch/);
  await assert.rejects(()=>open({minimumRevision:2}).recoverLastVerified({expectedGeneration:3}),/no independently verified recovery release/);
  const recovered=await reopened.recoverLastVerified({expectedGeneration:3});
  assert.equal(recovered.active.releaseRevision,1);assert.equal(recovered.highestReleaseRevision,3);
  assert.deepEqual((await open().current()).image,readFileSync(location(directory,one.active.image)));
  await assert.rejects(()=>reopened.activate({...artifact(2,42),expectedGeneration:4}),/already been activated/);
  assert.equal((await reopened.activate({...artifact(4,44),expectedGeneration:4})).highestReleaseRevision,4);
});
test("activation validates signatures before publishing objects; repeated content is stored once",async t=>{
  const {directory,artifact,open}=fixture(t),store=open(),a=artifact(1,42),b=artifact(2,42),forged=structuredClone(a.envelope);
  forged.signatures[0].sig=Buffer.alloc(64).toString("base64");
  await assert.rejects(()=>store.activate({...a,envelope:forged,expectedGeneration:0}),/publisher signature/);
  assert.equal(store.status().generation,0);
  const objects=()=>readdirSync(join(directory,"objects"),{withFileTypes:true}).filter(d=>d.isDirectory()).flatMap(d=>readdirSync(join(directory,"objects",d.name)));
  assert.equal(objects().length,0);
  const first=await store.activate({...a,expectedGeneration:0}),next=await store.activate({...b,expectedGeneration:1});
  assert.deepEqual(first.active.image,next.active.image);assert.deepEqual(first.active.program,next.active.program);
  assert.equal(objects().length,2);
  const wrong=generateKeyPairSync("ed25519").publicKey;
  await assert.rejects(()=>open({trustedPublicKeys:[wrong]}).current(),/publisher signature/);
  assert.throws(()=>open({channel:"other"}),/identity/);
});
test("active deployment launcher executes the verified private inode and rejects damaged content",{skip:!native},async t=>{
  const {directory,artifact,open}=fixture(t),store=open(),first=await store.activate({...artifact(1,42),expectedGeneration:0});
  const r=await runNativeActiveDeployment(open(),Buffer.alloc(0),{timeout:3000});
  assert.equal(r.status,0);assert.equal(r.stdout.readBigInt64LE(),42n);assert.equal(r.release.revision,1);
  unlinkSync(location(directory,first.active.image));
  await assert.rejects(()=>runNativeActiveDeployment(store,Buffer.alloc(0),{timeout:3000}),/ENOENT/);
});

test("release state is constructive GS with proven monotone activation and recovery guarantees",async()=>{
  const execution=await compileVerifiedNativeState(nativeDeploymentStateModel(),{solver:"native"});
  assert.equal(execution.proof.status,"proven");
  assert.deepEqual(execution.optimization.provenOperations,["activate","recover"]);
  const start=establishNativeState(execution,{highest:-1,active:-1}).state;
  const transition=(state,operation,revision)=>prepareNativeStateRequest(execution,state,{operation,arguments:{revision}},{retainState:true});
  const first=transition(start,"activate",2);
  assert.deepEqual(first.after,{highest:"2",active:"2"});
  const older=transition(first.after,"recover",0);
  assert.deepEqual(older.after,{highest:"2",active:"0"});
  assert.equal(transition(older.after,"activate",1).status,"rejected");
  assert.equal(transition(older.after,"activate",3).after.highest,"3");
});
function word(n){const b=Buffer.alloc(8);b.writeBigInt64LE(BigInt(n));return b;}
async function activateInputProgram(t){
  const f=fixture(t),program=compileNative("fn f(x:int)->int requires x>=0 && x<=100 = x+1;");
  const {image}=compileNativeLinuxExecutable(program,"f",f.trust.verification),
    {envelope}=signNativeLinuxDeployment(program,"f",image,{release:{channel:f.trust.channel,revision:1},privateKeys:[f.privateKey],verification:f.trust.verification});
  const store=f.open();
  await store.activate({program,name:"f",image,envelope,expectedGeneration:0});return {...f,store};
}
test("host-bound file ports admit all effects before I/O and publish only successful computation output",{skip:!native},async t=>{
  const {directory,store}=await activateInputProgram(t);
  const input=join(directory,"input"),output=join(directory,"output"),link=join(directory,"link");
  writeFileSync(input,word(7));writeFileSync(output,word(99));symlinkSync(input,link);
  const ports={source:{kind:"file",path:input,maxBytes:8},target:{kind:"file",path:output,maxBytes:8},
    symbolic:{kind:"file",path:link},small:{kind:"file",path:output,maxBytes:7},
    immutable:{kind:"file",path:output,replace:false}};
  const grant={read:["source"],write:["target"]},scoped=bindNativeDeploymentPorts(store,{ports,grant,execution:{timeout:3000}});
  grant.read.push("symbolic");ports.source.path=output;
  assert.deepEqual(scoped.access.operations,["read:source","write:target"]);
  await assert.rejects(()=>scoped.run({input:"source",output:"immutable"}),e=>e.code==="access-denied");
  await assert.rejects(()=>scoped.run({input:input,output:"target"}),e=>e.code==="access-denied");
  await assert.rejects(()=>scoped.run({input:"source",output:"target",expectedGeneration:0}),/revision conflict/);
  assert.equal(readFileSync(output).readBigInt64LE(),99n);
  const result=await scoped.run({input:"source",output:"target",expectedGeneration:1});
  assert.deepEqual(result.effects,{reads:["source"],writes:["target"]});
  assert.equal(result.output.bytes,8);assert.equal(readFileSync(output).readBigInt64LE(),8n);
  writeFileSync(input,word(101));
  const rejected=await scoped.run({input:"source",output:"target"});
  assert.equal(rejected.status,3);assert.equal(rejected.output,null);assert.deepEqual(rejected.effects.writes,[]);
  assert.equal(readFileSync(output).readBigInt64LE(),8n);
  const all=bindNativeDeploymentPorts(store,{ports,execution:{timeout:3000}});
  await assert.rejects(()=>all.run({input:"symbolic"}),/ELOOP/);
  await assert.rejects(()=>all.run({input:word(1),output:"small"}),/capacity exceeded/);
  await assert.rejects(()=>all.run({input:word(1),output:"immutable"}),/already exists/);
  assert.equal(readFileSync(output).readBigInt64LE(),8n);
  assert.equal(readdirSync(directory).some(n=>n.startsWith(".gs-effect-")),false);
});
test("HTTP ports use owner-bound endpoints and reject redirects, excess input and unauthorized effects",{skip:!native},async t=>{
  const {store}=await activateInputProgram(t),requests=[];
  const server=createServer(async(req,res)=>{
    const parts=[];for await(const chunk of req)parts.push(chunk);
    requests.push({url:req.url,method:req.method,body:Buffer.concat(parts)});
    if(req.url==="/source")res.end(word(12));
    else if(req.url==="/redirect"){res.writeHead(302,{Location:"/outside"});res.end();}
    else if(req.url==="/large")res.end(Buffer.alloc(9));
    else if(req.url==="/target"){res.writeHead(204);res.end();}
    else res.end(word(1));
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  try{
    const base="http://127.0.0.1:"+server.address().port;
    const ports={source:{kind:"http",url:base+"/source",maxBytes:8,timeout:3000},
      target:{kind:"http",url:base+"/target",writeMethod:"POST",maxBytes:8,timeout:3000},
      redirect:{kind:"http",url:base+"/redirect",timeout:3000},large:{kind:"http",url:base+"/large",maxBytes:8,timeout:3000}};
    const restricted=bindNativeDeploymentPorts(store,{ports,grant:{read:["source"],write:[]}});
    await assert.rejects(()=>restricted.run({input:"source",output:"target"}),e=>e.code==="access-denied");
    assert.equal(requests.length,0);
    const io=bindNativeDeploymentPorts(store,{ports,execution:{timeout:3000}});
    ports.target.url=base+"/outside";
    const result=await io.run({input:"source",output:"target"});
    assert.equal(result.status,0);assert.equal(result.output.status,204);
    assert.deepEqual(requests.map(({url,method})=>[url,method]),[["/source","GET"],["/target","POST"]]);
    assert.equal(requests[1].body.readBigInt64LE(),13n);
    await assert.rejects(()=>io.run({input:"redirect",output:"target"}));
    assert.equal(requests.some(r=>r.url==="/outside"),false);
    await assert.rejects(()=>io.run({input:"large",output:"target"}),/capacity exceeded/);
    assert.equal(requests.filter(r=>r.url==="/target").length,1);
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

test("deployment CLI activates, checks, executes and recovers the same native journal",{skip:!native},async t=>{
  const {directory,artifact,trust}=fixture(t),config=join(directory,"trust.json"),publicFile=join(directory,"public.pem"),store=join(directory,"release");
  writeFileSync(publicFile,trust.trustedPublicKeys[0].export({format:"pem",type:"spki"}));
  const opts={channel:trust.channel,keys:["public.pem"],verification:trust.verification,
    ports:{result:{kind:"file",path:"output.bin"}},grant:{read:[],write:["result"]},execution:{timeout:3000}};
  writeFileSync(config,JSON.stringify(opts));
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname;
  const call=(action,request,expected=true)=>{
    const args=[cli,"native-deployment",store,config,action];
    if(request!==undefined){
      const path=join(directory,"request.json");writeFileSync(path,JSON.stringify(request));args.push(path);
    }
    const r=spawnSync(process.execPath,args,{timeout:30000});
    if(!expected){assert.notEqual(r.status,0);return r.stderr.toString();}
    assert.equal(r.status,0,r.stderr.toString());return JSON.parse(r.stdout);
  };
  function packageRelease(n,value){
    const a=artifact(n,value),program="program-"+n+".gs",image="image-"+n,envelope="envelope-"+n+".json";
    writeFileSync(join(directory,program),"fn f()->int="+value+";");
    writeFileSync(join(directory,image),a.image);
    writeFileSync(join(directory,envelope),JSON.stringify(a.envelope));
    return {program,image,envelope,name:"f",expectedGeneration:n-1};
  }
  assert.equal(call("status").generation,0);
  const one=packageRelease(1,41),two=packageRelease(2,42);
  assert.equal(call("activate",one).active.releaseRevision,1);
  assert.equal(call("activate",two).highestReleaseRevision,2);
  assert.equal(call("check").release.revision,2);
  assert.equal(call("run",{inputBase64:"",output:"result",expectedGeneration:2}).status,0);
  assert.equal(readFileSync(join(directory,"output.bin")).readBigInt64LE(),42n);
  assert.equal(call("recover",{expectedGeneration:2,releaseRevision:1}).active.releaseRevision,1);
  assert.equal(call("run",{inputBase64:""}).release.revision,1);
  assert.equal(Buffer.from(call("run",{inputBase64:""}).stdoutBase64,"base64").readBigInt64LE(),41n);
  assert.match(call("activate",{...two,expectedGeneration:3},false),/already been activated/);
  assert.equal(call("status").highestReleaseRevision,2);
});

test("GS ML-DSA release signer interoperates with existing hybrid trust and journal without changing identities",{skip:!native},async t=>{
  const {directory,artifact,trust,privateKey}=fixture(t),seed=Buffer.alloc(32,43),signer=createNativeMlDsaReleaseSigner(seed);
  t.after(()=>signer.close());
  const {program,name,image}=artifact(1,42),release={channel:trust.channel,revision:1},keys=[trust.trustedPublicKeys[0],signer.publicKey];
  const {envelope}=signNativeLinuxDeployment(program,name,image,{release,privateKeys:[privateKey,signer],
    verification:trust.verification,signatureBackend:"gs"});
  const gsTrust={...trust,trustedPublicKeys:keys,signatureBackend:"gs"};
  const verified=verifyNativeLinuxDeployment(program,name,image,envelope,gsTrust);
  assert.deepEqual(verified.signers.map(s=>s.algorithm),["ed25519","ml-dsa-65"]);
  const host=spawnSync("openssl",["list","-signature-algorithms"],{encoding:"utf8"});
  if(host.status===0&&host.stdout.includes("ML-DSA-65"))
    assert.deepEqual(verifyNativeLinuxDeployment(program,name,image,envelope,{...gsTrust,signatureBackend:"host"}),verified);
  const modified=structuredClone(envelope),signature=Buffer.from(modified.signatures[1].sig,"base64");
  signature[0]^=1;modified.signatures[1].sig=signature.toString("base64");
  assert.throws(()=>verifyNativeLinuxDeployment(program,name,image,modified,gsTrust),/publisher signature/);
  assert.throws(()=>verifyNativeLinuxDeployment(program,name,image,envelope,{...gsTrust,signatureBackend:"unknown"}),/backend/);
  const store=openNativeDeploymentStore(directory,gsTrust);
  await store.activate({program,name,image,envelope,expectedGeneration:0});
  assert.equal((await openNativeDeploymentStore(directory,gsTrust).current()).release.revision,1);
  const r=await runNativeActiveDeployment(store,Buffer.alloc(0),{timeout:3000});
  assert.equal(r.status,0);assert.equal(r.stdout.readBigInt64LE(),42n);
  signer.close();
  assert.throws(()=>signNativeLinuxDeployment(program,name,image,{release,privateKeys:[signer],verification:trust.verification,signatureBackend:"gs"}),/expected a private|closed/);
});
test("owner CLI selects the GS ML-DSA seed signer and the existing verification ABI",{skip:!native},async t=>{
  const {directory,artifact,trust}=fixture(t),seed=Buffer.alloc(32,19),signer=createNativeMlDsaReleaseSigner(seed);
  t.after(()=>signer.close());
  const {image}=artifact(1,42),source=join(directory,"program.gs"),binary=join(directory,"program"),
    signing=join(directory,"signing.json"),trustFile=join(directory,"trust.json"),envelope=join(directory,"envelope.json");
  writeFileSync(source,"fn f()->int=42;");writeFileSync(binary,image);writeFileSync(join(directory,"seed"),seed,{mode:0o600});
  writeFileSync(join(directory,"public.der"),signer.publicKey.export({format:"der",type:"spki"}));
  writeFileSync(signing,JSON.stringify({keys:[{algorithm:"ml-dsa-65",seedFile:"seed"}],
    release:{channel:trust.channel,revision:1},verification:trust.verification,signatureBackend:"gs"}));
  writeFileSync(trustFile,JSON.stringify({keys:["public.der"],channel:trust.channel,verification:trust.verification,signatureBackend:"gs"}));
  const cli=new URL("../src/cli.mjs",import.meta.url).pathname;
  const run=args=>{const r=spawnSync(process.execPath,[cli,...args],{timeout:30000});assert.equal(r.status,0,r.stderr.toString());return JSON.parse(r.stdout);};
  assert.equal(run(["native-linux-sign",source,"f",binary,signing,envelope]).signers.length,1);
  assert.equal(run(["native-linux-signature-check",source,"f",binary,envelope,trustFile]).signers[0].algorithm,"ml-dsa-65");
});

test("signed resident sessions pin the verified release while the durable head advances",{skip:!native},async t=>{
  const {directory,trust,privateKey}=fixture(t),verification={isolate:true,regionOptions:{kind:"u32",resident:{capacityBytes:64}}},
    store=openNativeDeploymentStore(directory,{...trust,verification});
  function release(revision,value){
    const program=compileNative("fn f(a:ints)->int=ints_get(a,0,0)+"+value+";"),
      {image}=compileNativeLinuxExecutable(program,"f",verification),
      signed=signNativeLinuxDeployment(program,"f",image,{release:{channel:trust.channel,revision},privateKeys:[privateKey],verification});
    return {program,name:"f",image,envelope:signed.envelope};
  }
  const one=release(1,40),two=release(2,50);
  await store.activate({...one,expectedGeneration:0});
  const old=await openNativeActiveResidentDeployment(store,{timeout:5000});
  let current;
  const data=Buffer.alloc(12);data.writeBigUInt64LE(1n);data.writeUInt32LE(2,8);
  try{
    assert.equal((await old.run(data)).stdout.readBigInt64LE(),42n);
    await store.activate({...two,expectedGeneration:1});
    current=await openNativeActiveResidentDeployment(store,{timeout:5000});
    const a=await old.run(data),b=await current.run(data);
    assert.equal(a.stdout.readBigInt64LE(),42n);assert.equal(b.stdout.readBigInt64LE(),52n);
    assert.equal(a.generation,1);assert.equal(b.generation,2);
    assert.equal(a.release.revision,1);assert.equal(b.release.revision,2);assert.notEqual(a.imageHash,b.imageHash);
    assert.equal((await old.close()).status,0);assert.equal((await current.close()).status,0);
  }finally{await old.abort();if(current)await current.abort();}
});

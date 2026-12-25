import path from "node:path";
import { createHash, createPublicKey, KeyObject, sign, verify, createHmac, createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync, openSync, closeSync, unlinkSync, readSync, fstatSync, fsyncSync, renameSync, constants, createReadStream, statSync, readdirSync } from "node:fs";
import { tmpdir, hostname, cpus, availableParallelism, release as osRelease } from "node:os";
import { join, isAbsolute, dirname, resolve } from "node:path";
import { hashObject } from "./snapshot.mjs";
import { compileNative, validateNativeProgram, runNativeProgram } from "./native-language.mjs";
import { exportNativeProgramGraph } from "./native-program-codec.mjs";
import { openNativeJournal, NativeJournalConflict, publishStagedFile, syncDirectory, ensureDirectory, publishFile } from "./native-journal.mjs";
import { compileNativeState, establishNativeState, prepareNativeStateRequest, compileEffectAuthority } from "./native-state.mjs";
import { verifyNativeLinuxExecutable } from "./native-machine-linux-verify.mjs";
import { verifyNativeLinuxFrontend } from "./native-machine-linux-frontend.mjs";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { validateHeaderValue } from "node:http";
import { kernelHex as binaryGeometryHex } from "../scripts/legacy-archive/generated/native-binary-geometry.mjs";
import { kernelHex, initialWords, semanticHash } from "../scripts/legacy-archive/generated/native-sha256.mjs";
import { kernelHex as aesGcmHex, semanticHash as aesGcmHash } from "../scripts/legacy-archive/generated/native-aes-gcm.mjs";
import { kernelHex as keccakHex, initialWords as keccakInitialWords, semanticHash as keccakHash } from "../scripts/legacy-archive/generated/native-keccak.mjs";
import { kernelHex as mlkemPolynomialHex, initialWords as mlkemInitialWords, semanticHash as mlkemPolynomialHash } from "../scripts/legacy-archive/generated/native-mlkem-polynomial.mjs";
import { kernelHex as mldsaPolynomialHex, initialWords as mldsaInitialWords, semanticHash as mldsaPolynomialHash } from "../scripts/legacy-archive/generated/native-mldsa-polynomial.mjs";
import { kernelHex as kemProtocolHex, initialWords as kemProtocolWords } from "../scripts/legacy-archive/generated/native-mlkem-protocol.mjs";
import { kernelHex as dsaProtocolHex, initialWords as dsaProtocolWords } from "../scripts/legacy-archive/generated/native-mldsa-protocol.mjs";

// Detached authenticated deployment receipts for verified GS Linux artifacts.
// DSSE signs the exact typed payload bytes. The compiler proof, publisher
// identity and deployment revision are distinct observations.

const payloadType="application/vnd.gs-code.native-deployment.v1+json";
const schema="gs-code/native-deployment-v1";
const fail=reason=>{throw new Error("GS deployment: "+reason);};
const ml65Header=Buffer.from("308207b2300b0609608648016503040312038207a100","hex");
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const revision=x=>Number.isSafeInteger(x)&&x>=0;
const text=x=>typeof x==="string"&&x.length>0;
function releaseIdentity(value){
  if(!exact(value,["channel","revision"])||!text(value.channel)||!revision(value.revision))fail("invalid release identity");
  return {channel:value.channel,revision:value.revision};
}
function imageSnapshot(image){
  if(!(image instanceof Uint8Array)||!image.length)fail("expected executable bytes");
  return Buffer.from(image);
}
function verifyImage(program,name,bytes,options){
  return name===undefined?verifyNativeLinuxFrontend(program,bytes,options):
    verifyNativeLinuxExecutable(program,name,bytes,options);
}
function statement(manifest,release){
  return {schema,release,artifact:{target:manifest.target,kind:manifest.schema,
    entry:manifest.function??manifest.output.mode??"frontend",semanticHash:manifest.semanticHash,
    imageHash:manifest.imageHash,bytes:manifest.bytes,verification:manifest.status,
    protocolHash:hashObject({input:manifest.input,output:manifest.output,exitCodes:manifest.exitCodes,
      ...(manifest.responseFrame?{responseFrame:manifest.responseFrame}:{}),
      isolation:manifest.runtime.isolation??null})}};
}
// https://github.com/secure-systems-lab/dsse/blob/master/protocol.md
function pae(payload){
  const type=Buffer.from(payloadType,"utf8");
  return Buffer.concat([Buffer.from("DSSEv1 "+type.length+" "),type,Buffer.from(" "+payload.length+" "),payload]);
}
function fromBase64(value,length){
  if(typeof value!=="string"||!value.length||length!==undefined&&value.length!==4*Math.ceil(length/3))
    fail("invalid signature envelope encoding");
  const bytes=Buffer.from(value,"base64");
  if(bytes.toString("base64")!==value||length!==undefined&&bytes.length!==length)fail("invalid signature envelope encoding");
  return bytes;
}
function publicIdentity(key){
  if(!(key instanceof KeyObject)||key.type!=="public")fail("expected a trusted public KeyObject");
  const der=key.export({format:"der",type:"spki"});
  let algorithm,signatureBytes;
  if(key.asymmetricKeyType==="ed25519"){algorithm="ed25519";signatureBytes=64;}
  else if(der.length===1974&&der.subarray(0,ml65Header.length).equals(ml65Header)){
    algorithm="ml-dsa-65";signatureBytes=3309;
  }else fail("unsupported release signing key algorithm");
  return {key,der,keyid:sha(der),algorithm,signatureBytes};
}
function distinct(keys){
  if(!keys.length||new Set(keys.map(k=>k.keyid)).size!==keys.length)fail("expected distinct trusted release keys");
  return keys;
}
function temporary(message,fn){
  const dir=mkdtempSync(join(tmpdir(),"gs-deployment-signature-"));
  try{const path=join(dir,"message");writeFileSync(path,message,{mode:0o600});return fn(dir,path);}
  finally{rmSync(dir,{recursive:true,force:true});}
}
function openssl(args){
  // Only host configuration selects the executable and key path. No
  // private bytes are passed in arguments, environment or scratch files.
  const r=spawnSync("openssl",args,{stdio:["ignore","pipe","pipe"],timeout:30000,maxBuffer:1024*1024});
  if(r.error)fail("OpenSSL provider unavailable: "+r.error.code);
  if(r.status!==0)fail("OpenSSL signature operation unsuccessful");
  return r.stdout;
}
function signatureProvider(value){
  if(value!=="host"&&value!=="gs")fail("unknown signature backend");
  return value;
}
function verifySignature(key,message,signature,backend="host"){
  if(signature.length!==key.signatureBytes)return false;
  if(backend==="gs"&&key.algorithm==="ml-dsa-65")
    return nativeMlDsaVerify(key.der.subarray(ml65Header.length),message,signature,65);
  if(key.algorithm==="ed25519"||key.key.asymmetricKeyType==="ml-dsa-65")
    return verify(null,message,key.key,signature);
  // Transitional standard provider for Node releases lacking the
  // ML-DSA signing API. Scratch contains only public data.
  return temporary(message,(dir,path)=>{
    const pub=join(dir,"public.der"),sig=join(dir,"signature");
    writeFileSync(pub,key.der,{mode:0o600});writeFileSync(sig,signature,{mode:0o600});
    const r=spawnSync("openssl",["pkeyutl","-verify","-pubin","-keyform","DER","-inkey",pub,
      "-rawin","-in",path,"-sigfile",sig],{stdio:["ignore","pipe","pipe"],timeout:30000,maxBuffer:1024*1024});
    if(r.error)fail("OpenSSL provider unavailable: "+r.error.code);
    return r.status===0;
  });
}
const nativeReleaseSigners=new WeakMap();
// A scoped signer owns its private bytes. Its public identity is the
// same SPKI identity as an existing OpenSSL/Node ML-DSA-65 key.
export function createNativeMlDsaReleaseSigner(seed){
  const pair=nativeMlDsaKeyGenFromSeed(seed,65);
  try{
    const publicKey=createPublicKey({key:Buffer.concat([ml65Header,pair.publicKey]),format:"der",type:"spki"}),
      identity=publicIdentity(publicKey);
    let closed=false;
    const signer=Object.freeze({publicKey,close(){closed=true;pair.privateKey.fill(0);nativeReleaseSigners.delete(signer);}});
    nativeReleaseSigners.set(signer,{...identity,sign(message){
      if(closed)fail("native release signer is closed");
      return nativeMlDsaSign(pair.privateKey,message,65);
    }});
    return signer;
  }catch(error){pair.privateKey.fill(0);throw error;}
}
function signerIdentity(value){
  const native=nativeReleaseSigners.get(value);
  if(native)return native;
  if(value instanceof KeyObject&&value.type==="private"){
    const key=publicIdentity(createPublicKey(value));
    if(key.algorithm==="ml-dsa-65"&&value.asymmetricKeyType!=="ml-dsa-65")
      fail("ML-DSA private key needs the host OpenSSL key-file provider on this Node version");
    return {...key,sign:message=>sign(null,message,value)};
  }
  if(!exact(value,["mlDsa65KeyFile"])||typeof value.mlDsa65KeyFile!=="string"||!isAbsolute(value.mlDsa65KeyFile))
    fail("expected a private KeyObject or absolute ML-DSA-65 host key file");
  const path=value.mlDsa65KeyFile;
  const der=openssl(["pkey","-in",path,"-pubout","-outform","DER"]);
  const key=publicIdentity(createPublicKey({key:der,format:"der",type:"spki"}));
  if(key.algorithm!=="ml-dsa-65")fail("expected an ML-DSA-65 private key");
  return {...key,sign:message=>temporary(message,(_,msg)=>openssl(["pkeyutl","-sign","-rawin","-inkey",path,"-in",msg]))};
}
// Sign only a fresh independent verification of the captured image.
// name undefined selects the native frontend instead of a function entry.
export function signNativeLinuxDeployment(program,name,image,{release,privateKeys,verification={},signatureBackend="host"}={}){
  const backend=signatureProvider(signatureBackend),bytes=imageSnapshot(image),identity=releaseIdentity(structuredClone(release));
  if(!Array.isArray(privateKeys)||!privateKeys.length)fail("expected release signing keys");
  const manifest=verifyImage(program,name,bytes,verification);
  const keys=distinct(Array.from(privateKeys,signerIdentity)),payload=Buffer.from(JSON.stringify(statement(manifest,identity))),message=pae(payload);
  const signatures=keys.map(key=>{
    const signature=key.sign(message);
    if(!verifySignature(key,message,signature,backend))fail("signer did not produce a signature for its captured public key");
    return {keyid:key.keyid,sig:signature.toString("base64")};
  });
  return {manifest,envelope:{payloadType,payload:payload.toString("base64"),signatures}};
}
// The envelope never chooses trust, signature algorithms, or revision
// floor. A deployment can require both classical and post-quantum keys.
export function verifyNativeLinuxDeployment(program,name,image,envelope,{trustedPublicKeys,channel,minimumRevision=0,verification={},signatureBackend="host"}={}){
  if(!text(channel)||!revision(minimumRevision)||!Array.isArray(trustedPublicKeys))fail("expected trusted release context");
  const backend=signatureProvider(signatureBackend),bytes=imageSnapshot(image),keys=distinct(Array.from(trustedPublicKeys,publicIdentity)),e=structuredClone(envelope);
  if(!exact(e,["payloadType","payload","signatures"])||e.payloadType!==payloadType||!Array.isArray(e.signatures)||!e.signatures.length)
    fail("invalid signature envelope");
  const payload=fromBase64(e.payload),message=pae(payload),signatures=new Map();
  for(const s of e.signatures){
    if(!exact(s,["keyid","sig"])||typeof s.keyid!=="string"||! /^[a-f0-9]{64}$/.test(s.keyid)||signatures.has(s.keyid))
      fail("invalid or duplicate signature identity");
    signatures.set(s.keyid,s.sig);
  }
  for(const key of keys){
    if(!signatures.has(key.keyid)||!verifySignature(key,message,fromBase64(signatures.get(key.keyid),key.signatureBytes),backend))
      fail("required publisher signature not verified");
  }
  // Parse exactly the authenticated bytes, never an unauthenticated
  // manifest or a separately supplied copy of the signed statement.
  let record;
  try{record=JSON.parse(payload.toString("utf8"));}catch{fail("invalid authenticated statement");}
  if(!exact(record,["schema","release","artifact"])||record.schema!==schema)fail("unknown authenticated statement");
  const release=releaseIdentity(record.release);
  if(release.channel!==channel||release.revision<minimumRevision)fail("release context or revision mismatch");
  const manifest=verifyImage(program,name,bytes,verification);
  if(!payload.equals(Buffer.from(JSON.stringify(statement(manifest,release)))))fail("authenticated statement differs from verified artifact");
  return {manifest,release,signers:keys.map(({keyid,algorithm})=>({keyid,algorithm}))};
}

// A release is an ordinary content-addressed program and image plus a
// publisher envelope. The existing native journal is the sole activation
// boundary; it never publishes a reference to an unfinished upload.
const deploymentStoreSchema="gs-code/native-deployment-store-v1",deploymentStores=new WeakSet();
const contentHash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const objectRef=x=>exact(x,["hash","size"])&&contentHash(x.hash)&&revision(x.size);
const refOf=bytes=>({hash:sha(bytes),size:bytes.length});
let releaseModel;
export function nativeDeploymentStateModel(){
  return releaseModel??=compileNativeState(readFileSync(new URL("./selfhost/deployment-state.gs",import.meta.url),"utf8"));
}
export function openNativeDeploymentStore(directory,{channel,trustedPublicKeys,minimumRevision=0,verification={},objectDirectory,signatureBackend="host"}={}){
  if(!text(channel)||!revision(minimumRevision)||!Array.isArray(trustedPublicKeys))fail("expected trusted release context");
  const keys=distinct(Array.from(trustedPublicKeys,publicIdentity)).map(k=>k.key);
  const options=structuredClone(verification),trust={channel,trustedPublicKeys:keys,minimumRevision,verification:options,signatureBackend:signatureProvider(signatureBackend)};
  // Key rotation is an owner configuration decision. Changing configured
  // keys must never silently reset the journal's release high-water mark.
  const identity=hashObject([deploymentStoreSchema,channel]);
  const journal=openNativeJournal(directory,{kind:"native-deployment",identity,
    initial:{schema:deploymentStoreSchema,channel}});
  const genesis=journal.takeGenesisPayload();
  if(!exact(genesis,["schema","channel"])||genesis.schema!==deploymentStoreSchema||genesis.channel!==channel)
    fail("invalid deployment genesis");
  const objects=openNativeBinaryStore(objectDirectory??join(directory,"objects"));
  const model=nativeDeploymentStateModel(),releases=new Map();
  let state=establishNativeState(model,{highest:"-1",active:"-1"}).state;
  let head=journal.genesis,active=null,highest=null,verified,needsSync=false;
  function transition(operation,revision){
    const result=prepareNativeStateRequest(model,state,{operation,arguments:{revision}},{retainState:true});
    if(result.status!=="ok")fail(operation==="activate"?"release revision has already been activated":"invalid deployment recovery transition");
    return result.after;
  }
  function install(next){
    state=next;
    highest=state.highest==="-1"?null:Number(state.highest);
    active=state.active==="-1"?null:Number(state.active);
  }
  function replay(entry){
    const event=entry.payload;
    if(event?.kind==="activate"){
      if(!exact(event,["kind","release","program","image","name","envelope"])||!exact(event.release,["channel","revision"])||
        event.release.channel!==channel||!revision(event.release.revision)||
        !objectRef(event.program)||!objectRef(event.image)||!(event.name===null||text(event.name))||!object(event.envelope))
        fail("invalid deployment activation history");
      install(transition("activate",event.release.revision));releases.set(highest,event);
    }else if(event?.kind==="recover"){
      if(!exact(event,["kind","releaseRevision"])||!releases.has(event.releaseRevision))
        fail("invalid deployment recovery history");
      install(transition("recover",event.releaseRevision));
    }else fail("unknown deployment journal event");
    head=journal.cursor(entry);
  }
  function refresh(){
    for(let entry=journal.next(head);entry;entry=journal.next(head)){replay(entry);needsSync=true;}
    // Preserve the obligation even if a directory fsync fails transiently.
    if(needsSync){journal.sync();needsSync=false;}
  }
  function view(){
    const item=active===null?null:releases.get(active);
    return {channel,generation:head.revision,highestReleaseRevision:highest,
      active:item?{releaseRevision:active,image:structuredClone(item.image),program:structuredClone(item.program),name:item.name}:null};
  }
  function status(){refresh();return view();}
  function requireGeneration(expected){
    refresh();
    if(!revision(expected)||expected!==head.revision)throw new NativeJournalConflict();
  }
  async function readObject(ref){
    const descriptor=objects.acquireRead(ref.hash,ref.size);
    try{
      const bytes=Buffer.alloc(ref.size),digest=createHash("sha256");let offset=0;
      for await(const chunk of descriptor.stream()){
        if(chunk.length>bytes.length-offset)fail("deployment object extent mismatch");
        digest.update(chunk);Buffer.from(chunk.buffer,chunk.byteOffset,chunk.byteLength).copy(bytes,offset);offset+=chunk.length;
      }
      if(offset!==ref.size||digest.digest("hex")!==ref.hash)fail("deployment object checksum mismatch");
      return bytes;
    }finally{descriptor.close();}
  }
  async function checked(item){
    const graph=await readObject(item.program),image=await readObject(item.image);
    // Reuse only an already established in-process result for the exact
    // authenticated record and freshly checked content identities.
    if(verified?.item!==item){
      const program=validateNativeProgram(JSON.parse(graph.toString("utf8")));
      const result=verifyNativeLinuxDeployment(program,item.name??undefined,image,item.envelope,trust);
      if(result.release.revision!==item.release.revision||result.release.channel!==channel)
        fail("authenticated release differs from activation");
      verified={item,result};
    }
    return {image,...structuredClone(verified.result)};
  }
  function append(expected,event){
    requireGeneration(expected);
    const entry=journal.append(head,event);
    replay(entry);return view();
  }
  async function activate(request){
    const {expectedGeneration,name,envelope:given,program:input,image:raw}=request;
    requireGeneration(expectedGeneration);
    if(name!==undefined&&!text(name))fail("invalid deployment entry");
    const image=imageSnapshot(raw),envelope=structuredClone(given),
      program=typeof input==="string"?compileNative(input):validateNativeProgram(input);
    const result=verifyNativeLinuxDeployment(program,name,image,envelope,trust),n=result.release.revision;
    transition("activate",n);
    const graph=Buffer.from(JSON.stringify(exportNativeProgramGraph(program))),programRef=refOf(graph),imageRef=refOf(image);
    // Verify first; then publish and sync the two immutable content
    // objects. A losing CAS or interruption leaves no visible activation.
    await objects.put(graph,{expectedHash:programRef.hash,expectedSize:programRef.size});
    await objects.put(image,{expectedHash:imageRef.hash,expectedSize:imageRef.size});
    requireGeneration(expectedGeneration);
    return append(expectedGeneration,{kind:"activate",release:result.release,program:programRef,image:imageRef,
      name:name??null,envelope});
  }
  async function current(){
    refresh();
    const generation=head.revision,n=active;
    if(n===null)fail("no active deployment");
    const result=await checked(releases.get(n));
    requireGeneration(generation);
    return {...result,generation,highestReleaseRevision:highest};
  }
  async function recover({expectedGeneration,releaseRevision}){
    requireGeneration(expectedGeneration);
    if(!revision(releaseRevision)||!releases.has(releaseRevision)||releaseRevision===active)
      fail("unknown or already active recovery release");
    await checked(releases.get(releaseRevision));
    return append(expectedGeneration,{kind:"recover",releaseRevision});
  }
  async function recoverLastVerified({expectedGeneration}){
    requireGeneration(expectedGeneration);
    if(active===null)fail("no active deployment");
    // Recovery is explicit, not an invisible response to an attacker
    // inducing a failure. Never lower the external minimum revision.
    let currentError;
    try{await checked(releases.get(active));}catch(error){currentError=error;}
    requireGeneration(expectedGeneration);
    if(!currentError)fail("active deployment is already verified");
    const candidates=[...releases.keys()].filter(n=>n<active&&n>=minimumRevision).sort((a,b)=>b-a);
    for(const releaseRevision of candidates){
      let valid=true;try{await checked(releases.get(releaseRevision));}catch{valid=false;}
      requireGeneration(expectedGeneration);
      if(valid)return append(expectedGeneration,{kind:"recover",releaseRevision});
    }
    throw new Error("GS deployment: no independently verified recovery release",{cause:currentError});
  }
  refresh();
  const store=Object.freeze({status,activate,current,recover,recoverLastVerified});
  deploymentStores.add(store);return store;
}

// The launcher consumes the verified in-memory image, not a second
// lookup of an executable path. An unlinked private inode is inherited
// as fd 3 and executed through the Linux procfs descriptor interface.
export async function runNativeActiveDeployment(store,input,{timeout,maxBuffer,env={}}={}){
  if(!deploymentStores.has(store))fail("expected a native deployment store");
  if(!(input instanceof Uint8Array))fail("expected deployment input bytes");
  const data=Buffer.from(input),options=structuredClone({timeout,maxBuffer,env});
  const checked=await store.current();
  return runCheckedDeployment(checked,data,options);
}
function runCheckedDeployment({image,manifest,release,generation},data,{timeout,maxBuffer,env={},fileDescriptor}={}){
  if(manifest.input?.fileRegion){
    const region=manifest.input.fileRegion;
    if(region.dynamic)fail("dynamic borrowed file execution needs resident geometry");
    if(!Number.isInteger(fileDescriptor)||fileDescriptor<0||
      !fstatSync(fileDescriptor,{bigint:true}).isFile())fail("expected borrowed file descriptor");
    const file=openSync("/proc/self/fd/"+fileDescriptor,constants.O_RDONLY);
    try{
      const before=fstatSync(file,{bigint:true});
      if(!before.isFile()||before.size<BigInt(region.offset)+BigInt(region.bytes))fail("borrowed file extent");
      const result=withNativeImageDescriptor(image,fd=>{
        const r=spawnSync("/proc/self/fd/4",[],{input:data,stdio:["pipe","pipe","pipe",file,fd],env,
          ...(timeout===undefined?{}:{timeout}),...(maxBuffer===undefined?{}:{maxBuffer})});
        if(r.error)throw r.error;
        return {release,generation,imageHash:manifest.imageHash,status:r.status,signal:r.signal,stdout:r.stdout,stderr:r.stderr};
      });
      const after=fstatSync(file,{bigint:true});
      if(before.size!==after.size||before.mtimeNs!==after.mtimeNs||
        before.ctimeNs!==after.ctimeNs&&before.nlink===after.nlink)fail("borrowed file changed");
      return result;
    }finally{closeSync(file);}
  }
  if(fileDescriptor!==undefined)fail("unexpected borrowed file descriptor");
  return withNativeImageDescriptor(image,fd=>{
    const r=spawnSync("/proc/self/fd/3",[],{input:data,stdio:["pipe","pipe","pipe",fd],env,
      ...(timeout===undefined?{}:{timeout}),...(maxBuffer===undefined?{}:{maxBuffer})});
    if(r.error)throw r.error;
    return {release,generation,imageHash:manifest.imageHash,status:r.status,signal:r.signal,stdout:r.stdout,stderr:r.stderr};
  });
}

export function openNativeResidentExecution(program,name,image,{verification={},timeout,env={},fileDescriptor,fileGeometry}={}){
  const bytes=imageSnapshot(image),manifest=verifyImage(program,name,bytes,{...structuredClone(verification),isolate:true});
  return openCheckedResident({image:bytes,manifest},{timeout,env:structuredClone(env),fileDescriptor,fileGeometry});
}
// Record timing is advisory. The same two-corpus paired acceptance
// law used by scalar machine tuning selects between independently
// reproduced resident images, not between supplied executable bytes.
const recordTimingSchema="gs-code/resident-record-timing-v1";
const vectorModes=Object.freeze(["auto","avx2","scalar"]);
function residentTimingHost(){
  let cpu="";
  try{cpu=readFileSync("/proc/cpuinfo","utf8").split("\n\n")[0].split("\n")
    .filter(l=>/^(vendor_id|cpu family|model\s|model name|stepping|microcode|flags)\s*:/.test(l)).join("\n");}catch{}
  return hashObject([hostname(),process.platform,process.arch,osRelease(),process.versions.node,
    cpus()[0]?.model??"",availableParallelism(),cpu]);
}
async function residentTimingVariants(program,name,regionOptions,env){
  const p=validateNativeProgram(program),options=structuredClone(regionOptions??{}),incumbent=options.vectorization??"auto",
    incumbentFusion=options.loopFusion??true;
  if(!vectorModes.includes(incumbent)||typeof incumbentFusion!=="boolean"||!options.resident)fail("expected resident record timing options");
  const {compileNativeLinuxExecutable}=await import("./native-machine-linux.mjs");
  const byImage=new Map(),modes=[incumbent,...vectorModes.filter(m=>m!==incumbent)],alternate=[];
  function candidate(mode,loopFusion){
    const verification={regionOptions:{...options,vectorization:mode,loopFusion},isolate:true},
      compiled=compileNativeLinuxExecutable(p,name,verification),
      manifest=verifyNativeLinuxExecutable(p,name,compiled.image,verification);
    if(!manifest.responseFrame||!manifest.input.resident)fail("expected resident record candidate");
    const id=manifest.imageHash,route={vectorization:mode,loopFusion};
    if(byImage.has(id)){
      const c=byImage.get(id);if(!c.modes.includes(mode))c.modes.push(mode);c.routes.push(route);
    }else byImage.set(id,{id,mode,loopFusion,modes:[mode],routes:[route],image:compiled.image,manifest,verification});
    return manifest;
  }
  for(const mode of modes){
    const manifest=candidate(mode,incumbentFusion);
    if(mode!=="scalar"&&(!incumbentFusion||
      manifest.kernel.machine.internalProjections?.some(p=>p.fusion||p.recurrence)))alternate.push(mode);
  }
  for(const mode of alternate)candidate(mode,!incumbentFusion);
  const candidates=[...byImage.values()],context={
    environment:residentTimingHost(),semanticHash:p.semanticHash,entry:name,
    options:hashObject({...candidates[0].manifest.options,vectorization:incumbent,loopFusion:incumbentFusion}),
    environmentOptions:hashObject(env),incumbent:candidates[0].id,
    candidates:candidates.map(c=>({id:c.id,mode:c.mode,modes:c.modes.slice(),loopFusion:c.loopFusion,routes:c.routes,bytes:c.image.length}))
  };
  return {program:p,context,candidates};
}
function timingCorpus(value){
  if(!Array.isArray(value)||value.length!==2||value.some(c=>!Array.isArray(c)||!c.length||
    c.some(f=>!(f instanceof Uint8Array))))fail("expected two nonempty public calibration corpora");
  const frames=value.map(c=>c.map(f=>Buffer.from(f)));
  const ids=frames.map(c=>hashObject(c.map(f=>sha(f))));
  if(ids[0]===ids[1]){for(const c of frames)for(const f of c)f.fill(0);fail("calibration corpora must differ");}
  return {frames,ids};
}
function timingRows(body,context){
  if(!exact(body,["schema","context","corpora","repeats","selected","elapsedNs"])||body.schema!==recordTimingSchema||
    !Number.isSafeInteger(body.elapsedNs)||body.elapsedNs<=0||
    hashObject(body.context)!==hashObject(context)||!Number.isSafeInteger(body.repeats)||body.repeats<5||body.repeats>31||
    !context.candidates.some(c=>c.id===body.selected)||
    !Array.isArray(body.corpora)||body.corpora.length!==2||body.corpora[0]?.identity===body.corpora[1]?.identity)
    fail("invalid or foreign resident timing evidence");
  const rows=body.corpora.map(c=>{
    if(!exact(c,["identity","frames","measurements"])||!/^([a-f0-9]{64})$/.test(c.identity)||
       !Number.isSafeInteger(c.frames)||c.frames<1||!Array.isArray(c.measurements)||c.measurements.length!==context.candidates.length)
      fail("invalid resident timing corpus");
    return context.candidates.map((candidate,i)=>{
      const row=c.measurements[i];
      if(!exact(row,["id","times"])||row.id!==candidate.id||!Array.isArray(row.times)||
        row.times.length!==body.repeats||row.times.some(t=>!Number.isSafeInteger(t)||t<=0))
        fail("invalid resident timing measurement");
      return {id:row.id,times:row.times.slice(),penalty:0};
    });
  });
  return rows;
}
async function selectRecordTiming(body,context){
  const {selectConfirmedMachineTiming}=await import("./native-machine.mjs"),
    rows=timingRows(body,context),decision=selectConfirmedMachineTiming(rows,context.incumbent);
  const selected=decision.paired.find(r=>r.entry.id===decision.selected.id),
    base=rows.map(c=>c.find(r=>r.id===context.incumbent).times.slice().sort((a,b)=>a-b)),
    upper=[selected.upper,selected.confirmation.upper],
    savingNs=Math.max(0,Math.floor(Math.min(...base.map((times,i)=>
      times[Math.floor((times.length-1)*.25)]*Math.max(0,10000-upper[i])/10000))));
  return {id:decision.selected.id,measurements:decision.paired.map(r=>({
    id:r.entry.id,medianRatioBps:Math.round(r.ratio),upperRatioBps:Math.round(r.upper),
    confirmationMedianRatioBps:Math.round(r.confirmation.ratio),confirmationUpperRatioBps:Math.round(r.confirmation.upper)
  })),economics:{measuredTuningCostNs:body.elapsedNs,observedSavingNsPerCall:savingNs,
    ...(savingNs?{breakEvenCalls:Math.ceil(body.elapsedNs/savingNs)}:{})}};
}
function selectedRecordVariant(plan,id,timing){
  const c=plan.candidates.find(x=>x.id===id);if(!c)fail("unknown resident timing candidate");
  return {image:Buffer.from(c.image),manifest:structuredClone(c.manifest),verification:structuredClone(c.verification),
    vectorization:c.mode,loopFusion:c.loopFusion,timing};
}
// Caller supplies public representative record frames, not production
// secret inputs. Each corpus is snapshotted before any asynchronous
// work; all complete results are compared against the scalar image.
export async function benchmarkNativeResidentRecord(program,name,{regionOptions,corpora,repeats=7,timeout=20000,env={}}={}){
  if(!Number.isSafeInteger(repeats)||repeats<5||repeats>31)fail("invalid resident timing repeat count");
  const started=process.hrtime.bigint(),options=structuredClone({regionOptions,timeout,env}),
    captured=timingCorpus(corpora),workers=[];
  try{
    const plan=await residentTimingVariants(program,name,options.regionOptions,options.env),{context,candidates}=plan;
    if(candidates.length===1)return selectedRecordVariant(plan,context.incumbent,{status:"retained",reason:"identical-images"});
    for(const c of candidates)workers.push(openCheckedResident(c,options));
    const reference=candidates.findIndex(c=>c.modes.includes("scalar")),measurements=[];
    for(let ci=0;ci<captured.frames.length;ci++){
      const frames=captured.frames[ci],expected=[];
      try{
        for(const frame of frames){
          const q=await workers[reference].run(frame);
          if(q.status!==0){q.stdout.fill(0);fail("calibration frame was not admitted");}
          expected.push(q.stdout);
        }
        const times=candidates.map(()=>[]);
        async function batch(i){
          let elapsed=0n;
          for(let j=0;j<frames.length;j++){
            const t=process.hrtime.bigint(),q=await workers[i].run(frames[j]);
            elapsed+=process.hrtime.bigint()-t;
            try{if(q.status!==0||!q.stdout.equals(expected[j]))fail("resident candidate differs from scalar reference");}
            finally{q.stdout.fill(0);}
          }
          return Math.max(1,Math.round(Number(elapsed)/frames.length));
        }
        for(let i=0;i<candidates.length;i++)await batch(i);
        for(let pass=0;pass<repeats;pass++)for(let j=0;j<candidates.length;j++){
          const i=((pass%2?candidates.length-1-j:j)+pass+ci)%candidates.length;
          times[i].push(await batch(i));
        }
        measurements.push({identity:captured.ids[ci],frames:frames.length,
          measurements:candidates.map((c,i)=>({id:c.id,times:times[i]}))});
      }finally{for(const bytes of expected)bytes.fill(0);}
    }
    await Promise.all(workers.map(w=>w.close()));
    const body={schema:recordTimingSchema,context,corpora:measurements,repeats,selected:context.incumbent,
      elapsedNs:Math.max(1,Number(process.hrtime.bigint()-started))},
      decision=await selectRecordTiming(body,context);
    body.selected=decision.id;
    return selectedRecordVariant(plan,decision.id,{status:decision.id===context.incumbent?"retained":"improved",
      receipt:{id:hashObject(body),body},measurements:decision.measurements,economics:decision.economics});
  }finally{
    await Promise.all(workers.map(w=>w.abort()));
    for(const c of captured.frames)for(const frame of c)frame.fill(0);
  }
}
// Replay costs only after regenerating all candidate images on this
// host. An altered receipt cannot supply code or bypass verification.
export async function replayNativeResidentRecordTiming(program,name,{regionOptions,receipt,env={}}={}){
  const captured=structuredClone({regionOptions,receipt,env}),plan=await residentTimingVariants(program,name,captured.regionOptions,captured.env),
    r=captured.receipt;
  if(!exact(r,["id","body"])||r.id!==hashObject(r.body))fail("invalid resident timing receipt");
  const decision=await selectRecordTiming(r.body,plan.context);
  if(r.body.selected!==decision.id)fail("resident timing selection mismatch");
  return selectedRecordVariant(plan,decision.id,{status:"replayed",receipt:r,measurements:decision.measurements,
    economics:decision.economics});
}

export async function openNativeActiveResidentDeployment(store,{timeout,env={}}={}){
  if(!deploymentStores.has(store))fail("expected a native deployment store");
  const options=structuredClone({timeout,env}),checked=await store.current();
  if(!checked.manifest.runtime.isolation)fail("resident deployment requires an isolated verified image");
  return openCheckedResident(checked,options);
}

// Source-owned combined AES-GCM is one use of the generic resident
// transport, not a separate process manager or cryptographic protocol.
export async function openNativeResidentAes256Gcm({timeout,env={},cryptoAcceleration="auto"}={}){
  const options=structuredClone({timeout,env}),{compileNativeLinuxExecutable}=await import("./native-machine-linux.mjs"),
    {readSelfhostSource}=await import("./selfhost/modules.mjs"),
    {bootstrapTargets}=await import("./selfhost/bootstrap-targets.mjs"),
    target=bootstrapTargets.find(t=>t.source==="selfhost/aes-gcm.gs"),program=compileNative(readSelfhostSource(target)),
    header=Number(runNativeProgram(program,"gcm_header_words",{})),recordBytes=Number(runNativeProgram(program,"gcm_record_bytes",{})),
    blocks=Math.ceil(recordBytes/16),name="aes256_gcm_record",
    regionOptions={kind:"u32",entryDomains:{ab:[0,blocks],db:[0,blocks],an:[0,recordBytes],dn:[0,recordBytes]},
      cryptoAcceleration,resident:{capacityBytes:header*4+32*blocks}},
    compiled=compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true}),
    session=openCheckedResident(compiled,options);
  try{
    const transport=bindNativeGcmRecordTransport(session.run,{header,recordBytes});
    return Object.freeze({...session,...transport});
  }catch(error){await session.abort();throw error;}
}

// SHA-256, HMAC and HKDF are a single source-owned computation graph.
// The checked output span exposes only the requested digest/derived bytes.
export async function openNativeResidentSha256({capacityBytes=1048576,timeout,env={},cryptoAcceleration="auto"}={}){
  const options=structuredClone({timeout,env}),{compileNativeLinuxExecutable}=await import("./native-machine-linux.mjs"),
    {readSelfhostSource}=await import("./selfhost/modules.mjs"),
    {bootstrapTargets}=await import("./selfhost/bootstrap-targets.mjs"),
    target=bootstrapTargets.find(t=>t.source==="selfhost/sha256.gs"),program=compileNative(readSelfhostSource(target)),
    constant=n=>Number(runNativeProgram(program,"sha256_protocol_"+n,{})),header=constant("header"),
    workspace=Array.from(runNativeProgram(program,"sha256_workspace",{}),Number);
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<4*header||capacityBytes>0xffffffff)
    fail("invalid resident SHA arena capacity");
  const maximum=Math.min(capacityBytes,4294967198),name="sha256_protocol",
    regionOptions={kind:"u32",entryDomains:{mode:[0,2],keyBytes:[0,maximum],dataBytes:[0,maximum],
      infoBytes:[0,maximum],length:[0,8160]},cryptoAcceleration,resident:{capacityBytes},
      outputSpan:{statusWord:constant("status"),startWord:constant("start"),lengthWord:constant("length"),successValue:1}},
    compiled=compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true}),session=openCheckedResident(compiled,options);
  try{return Object.freeze({...session,...bindNativeSha256RecordTransport(session.run,{header,capacityBytes,workspace})});}
  catch(error){await session.abort();throw error;}
}

// The complete FIPS 203 graph is compiled from its registered source
// closure. No polynomial, XOF state or intermediate secret is transported.
export async function openNativeResidentMlKem({timeout,env={},initialBudget=8,memoryChecks="admitted",vectorization="auto",loopFusion=true,timingReceipt}={}){
  const options=structuredClone({timeout,env,timingReceipt}),
    {compileNativeLinuxExecutable}=await import("./native-machine-linux.mjs"),
    {readSelfhostSource,mlkemProtocolModule}=await import("./selfhost/modules.mjs"),
    program=compileNative(readSelfhostSource(mlkemProtocolModule)),name="kem_protocol",
    constant=n=>Number(runNativeProgram(program,"kem_"+n,{})),words=constant("arena_words"),
    workspace=Array.from(runNativeProgram(program,"kem_workspace",{}),Number),
    regionOptions={kind:"u32",entryDomains:{mode:[0,2],k:[2,4],budget:[1,4294967295]},
      minimumRecords:words,memoryChecks,vectorization,loopFusion,resident:{capacityBytes:4*words},outputSpan:{statusWord:constant("status_word"),startWord:constant("start_word"),lengthWord:constant("length_word"),successValue:1}},
    compiled=options.timingReceipt===undefined?compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true}):
      await replayNativeResidentRecordTiming(program,name,{regionOptions,receipt:options.timingReceipt,env:options.env}),
    session=openCheckedResident(compiled,options);
  try{
    return Object.freeze({...session,...(compiled.timing?{timing:compiled.timing,vectorization:compiled.vectorization,loopFusion:compiled.loopFusion}:{}),
      ...bindNativeMlKemRecordTransport(session.run,{words,workspace,
      inputBase:constant("input_base"),extraBase:constant("extra_base"),initialBudget})});
  }catch(error){await session.abort();throw error;}
}

// Pure FIPS 204 with one matrix expansion per signature and no host
// polynomial or intermediate digest traffic.
export async function openNativeResidentMlDsa({capacityBytes=1048576,timeout,env={},initialBudget=8,memoryChecks="admitted",vectorization="auto",loopFusion=true,timingReceipt}={}){
  const options=structuredClone({timeout,env,timingReceipt}),
    {compileNativeLinuxExecutable}=await import("./native-machine-linux.mjs"),
    {readSelfhostSource,mldsaProtocolModule}=await import("./selfhost/modules.mjs"),
    program=compileNative(readSelfhostSource(mldsaProtocolModule)),name="dsa_protocol",
    constant=n=>Number(runNativeProgram(program,"dsa_"+n,{})),minWords=constant("min_words"),
    workspace=Array.from(runNativeProgram(program,"dsa_workspace",{}),Number);
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<4*minWords||capacityBytes>0xffffffff)
    fail("invalid resident ML-DSA arena capacity");
  const regionOptions={kind:"u32",entryDomains:{mode:[0,2],set:[44,87],budget:[1,4294967295],
      messageBytes:[0,Math.min(capacityBytes-4*minWords,4294967231)]},
    minimumRecords:minWords,memoryChecks,vectorization,loopFusion,resident:{capacityBytes},outputSpan:{statusWord:constant("status_word"),startWord:constant("start_word"),lengthWord:constant("length_word"),successValue:1}},
    compiled=options.timingReceipt===undefined?compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true}):
      await replayNativeResidentRecordTiming(program,name,{regionOptions,receipt:options.timingReceipt,env:options.env}),
    session=openCheckedResident(compiled,options);
  try{return Object.freeze({...session,...(compiled.timing?{timing:compiled.timing,vectorization:compiled.vectorization,loopFusion:compiled.loopFusion}:{}),
    ...bindNativeMlDsaRecordTransport(session.run,{minWords,capacityBytes,workspace,
    inputBase:constant("input_base"),signatureBase:constant("signature_base"),randomBase:constant("random_base"),
    messageBase:constant("message_base"),initialBudget})});}
  catch(error){await session.abort();throw error;}
}

// Host-bound byte ports connect the existing native stdin/stdout ABI to
// resources without giving untrusted request data authority over paths,
// network addresses or methods. All port effects are admitted before I/O.
function byteCapacity(value){
  if(value===undefined)return Number.MAX_SAFE_INTEGER;
  if(!revision(value))fail("invalid port capacity");
  return value;
}
function boundedFile(path,maxBytes){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const stat=fstatSync(fd);
    if(!stat.isFile()||!revision(stat.size))fail("expected an ordinary file port");
    if(stat.size>maxBytes)fail("input port capacity exceeded");
    const bytes=Buffer.alloc(stat.size);let at=0;
    while(at<bytes.length){
      const n=readSync(fd,bytes,at,bytes.length-at,at);
      if(!n)fail("file port changed while reading");at+=n;
    }
    if(readSync(fd,Buffer.alloc(1),0,1,at)!==0)fail("file port changed while reading");
    return bytes;
  }finally{closeSync(fd);}
}
function publishPortFile(path,bytes,{replace,fileMode}){
  const parent=dirname(path),stage=mkdtempSync(join(parent,".gs-effect-")),temporary=join(stage,"bytes");
  let fd,published=false;
  try{
    fd=openSync(temporary,"wx",fileMode);
    writeFileSync(fd,bytes);fsyncSync(fd);closeSync(fd);fd=undefined;
    if(replace){
      renameSync(temporary,path);published=true;syncDirectory(parent);
    }else{
      if(!publishStagedFile(parent,path,temporary))fail("output port already exists");
      published=true;
    }
  }catch(error){
    if(published)throw new Error("GS deployment: output publication outcome uncertain",{cause:error});
    throw error;
  }finally{if(fd!==undefined)closeSync(fd);rmSync(stage,{recursive:true,force:true});}
}
async function readResponse(response,maxBytes){
  if(!response.ok){await response.body?.cancel();fail("input port HTTP status "+response.status);}
  if(!response.body)return Buffer.alloc(0);
  const reader=response.body.getReader(),parts=[];let size=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      if(value.byteLength>maxBytes-size)fail("input port capacity exceeded");
      parts.push(Buffer.from(value));size+=value.byteLength;
    }
    return Buffer.concat(parts,size);
  }catch(error){try{await reader.cancel();}catch{}throw error;}
  finally{reader.releaseLock();}
}
function compilePort(name,value){
  if(!object(value))fail("invalid external port "+name);
  const maxBytes=byteCapacity(value.maxBytes);
  const checkOutput=bytes=>{if(bytes.length>maxBytes)fail("output port capacity exceeded");};
  if(value.kind==="file"){
    if(!text(value.path)||!isAbsolute(value.path)||Object.keys(value).some(k=>!["kind","path","maxBytes","replace","fileMode"].includes(k)))
      fail("invalid file port");
    const path=resolve(value.path),replace=value.replace??true,fileMode=value.fileMode??0o600;
    if(typeof replace!=="boolean"||!revision(fileMode)||fileMode>0o777)fail("invalid file publication options");
    return {kind:"file",read:()=>boundedFile(path,maxBytes),
      write:bytes=>{checkOutput(bytes);publishPortFile(path,bytes,{replace,fileMode});return {};}};
  }
  if(value.kind==="http"){
    if(!text(value.url)||Object.keys(value).some(k=>!["kind","url","maxBytes","headers","readMethod","writeMethod","timeout"].includes(k)))
      fail("invalid HTTP port");
    const url=new URL(value.url);
    if(!["http:","https:"].includes(url.protocol))fail("expected HTTP or HTTPS port");
    const headers=new Headers(value.headers),readMethod=value.readMethod??"GET",writeMethod=value.writeMethod??"PUT",timeout=value.timeout;
    if(!text(readMethod)||!text(writeMethod)||timeout!==undefined&&(!revision(timeout)||timeout===0))fail("invalid HTTP port options");
    const request=(method,body)=>fetch(url.href,{method,headers,redirect:"error",
      ...(body===undefined?{}:{body}),...(timeout===undefined?{}:{signal:AbortSignal.timeout(timeout)})});
    return {kind:"http",read:async()=>readResponse(await request(readMethod),maxBytes),
      async write(bytes){
        checkOutput(bytes);
        const response=await request(writeMethod,bytes);
        try{
          if(!response.ok)fail("output port HTTP status "+response.status);
          return {status:response.status};
        }finally{await response.body?.cancel();}
      }};
  }
  fail("unknown external port kind");
}
export function bindNativeDeploymentPorts(store,{ports,grant,execution={}}={}){
  if(!deploymentStores.has(store)||!object(ports))fail("expected native deployment and host-bound ports");
  const resources=new Map(Object.entries(structuredClone(ports)).map(([name,value])=>[name,compilePort(name,value)])),
    actions=[...resources.keys()].flatMap(name=>[
      {name:"read:"+name,effects:{reads:[name],writes:[]}},
      {name:"write:"+name,effects:{reads:[],writes:[name]}}
    ]),
    authority=compileEffectAuthority([...resources.keys()],actions,grant===undefined?{read:"*",write:"*"}:grant),
    runOptions=structuredClone(execution);
  return Object.freeze({
    access:authority.descriptor,
    async run(request={}){
      if(!object(request)||Object.keys(request).some(k=>!["input","output","expectedGeneration"].includes(k)))
        fail("invalid deployment port request");
      const input=request.input,output=request.output,expectedGeneration=request.expectedGeneration;
      if(input!==undefined&&typeof input!=="string"&&!(input instanceof Uint8Array)||
        output!==undefined&&!text(output)||expectedGeneration!==undefined&&!revision(expectedGeneration))
        fail("invalid deployment port selection");
      const inputName=typeof input==="string"?input:undefined,inline=inputName===undefined?Buffer.from(input??[]):undefined;
      const reads=inputName===undefined?[]:[inputName],writes=output===undefined?[]:[output];
      authority.admit([...reads.map(n=>"read:"+n),...writes.map(n=>"write:"+n)]);
      const checked=await store.current();
      if(expectedGeneration!==undefined&&checked.generation!==expectedGeneration)throw new NativeJournalConflict();
      const data=inputName===undefined?inline:await resources.get(inputName).read();
      const result=runCheckedDeployment(checked,data,runOptions);
      const effects={reads,writes};
      if(output===undefined)return {...result,effects};
      const {stdout,...receipt}=result;
      if(result.status!==0||result.signal!==null)return {...receipt,effects:{reads,writes:[]},output:null};
      const port=resources.get(output),observation=await port.write(stdout);
      return {...receipt,effects,output:{port:output,kind:port.kind,hash:sha(stdout),bytes:stdout.length,...observation}};
    }
  });
}

// --- Merged from src/native-deployment.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Shared lightweight Linux execution transport. Semantic compilation
// and verification live at the caller; this module imports only host IO.
const _r12g1_fail=reason=>{throw new Error("GS deployment: "+reason);};
export function withNativeImageDescriptor(image,invoke){
  if(process.platform!=="linux"||process.arch!=="x64")_r12g1_fail("native deployment launcher requires Linux x86-64");
  const dir=mkdtempSync(join(tmpdir(),"gs-deployment-run-")),file=join(dir,"image");
  let fd;
  try{
    writeFileSync(file,image,{flag:"wx",mode:0o700});
    fd=openSync(file,"r");unlinkSync(file);
    return invoke(fd);
  }finally{if(fd!==undefined)closeSync(fd);rmSync(dir,{recursive:true,force:true});}
}

// Bootstrap images have an exact build-time identity. Open that inode,
// check the actual bytes, and execute the same descriptor. Unlike
// arbitrary deployment images, this does not create a private ELF copy.
export function withCheckedNativeImageFile(file,expected,bytes,invoke){
  if(process.platform!=="linux"||process.arch!=="x64")_r12g1_fail("native deployment launcher requires Linux x86-64");
  const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{
    const before=fstatSync(fd,{bigint:true});
    if(!before.isFile()||before.size!==BigInt(bytes))_r12g1_fail("bootstrap image extent mismatch");
    const hash=createHash("sha256").update(readFileSync(fd)).digest("hex"),after=fstatSync(fd,{bigint:true});
    if(hash!==expected||after.dev!==before.dev||after.ino!==before.ino||after.size!==before.size||
      after.mtimeNs!==before.mtimeNs||after.ctimeNs!==before.ctimeNs)_r12g1_fail("bootstrap image identity mismatch");
    return invoke(fd);
  }finally{closeSync(fd);}
}
// Generic resident transport for a freshly verified record image. The
// machine protocol is the authority for computation and rejection; the
// host only prevents malformed byte frames from desynchronizing a pipe.
const residentWidths=Object.freeze({"u8-le":1,"u16-le":2,"s32-le":4,"u32-le":4,"safe64-le":8});
function residentRequestExtent(manifest,data){
  const {regions,scalars,recordExtent,zeroInitializedRegion,resident,fileRegion}=manifest.input,
    header=8*(regions.length+scalars.length);
  if(data.length<header)_r12g1_fail("truncated resident request header");
  let total=0n,wire=BigInt(header),first=0n;
  for(let i=0;i<regions.length;i++){
    const count=data.readBigUInt64LE(8*i),width=residentWidths[regions[i].encoding];
    if(!width||count>0xffffffffn||recordExtent!==undefined&&count!==BigInt(recordExtent))
      _r12g1_fail("invalid resident region extent");
    const bytes=count*BigInt(width);
    if(fileRegion&&i===regions.length-1){
      if(count!==BigInt(fileRegion.records)||bytes!==BigInt(fileRegion.bytes))_r12g1_fail("invalid resident file region extent");
      continue;
    }
    total+=bytes;
    if(!i)first=bytes;
    if(i!==0||zeroInitializedRegion===undefined)wire+=bytes;
  }
  if(total>BigInt(resident.capacityBytes)||wire!==BigInt(data.length))_r12g1_fail("resident request capacity or framing");
  for(let i=0;i<scalars.length;i++)if(scalars[i].type==="bool"&&data.readBigUInt64LE(8*(regions.length+i))>1n)
    _r12g1_fail("invalid resident Boolean header");
  return manifest.output.type==="bytes"?{maximum:Number(manifest.output.length==="checked-first-region-byte-span"?first:first/4n)}:
    {exact:manifest.output.type==="ints"?Number(first):8};
}
export function openCheckedResident({image,manifest,release,generation,imageFile},{timeout,env={},fileDescriptor,fileGeometry}={}){
  if(manifest.schema!=="gs-code/native-linux-regions-v1"||!manifest.responseFrame||!manifest.input.resident)
    _r12g1_fail("expected a verified resident record image");
  if(timeout!==undefined&&(!Number.isInteger(timeout)||timeout<1||timeout>0x7fffffff))_r12g1_fail("invalid resident request timeout");
  // The dynamic image accepts geometry only as a startup descriptor.
  // Specialize the checked wire shape, never the executable bytes.
  let region=manifest.input.fileRegion,boot;
  if(region?.dynamic){
    const {offset,records}=fileGeometry??{},bytes=records*region.width,
      arena=region.ownedPages+offset%4096+bytes;
    if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(records)||records<1||
      !Number.isSafeInteger(bytes)||!Number.isSafeInteger(offset+bytes)||arena>region.maximumArenaBytes)
      _r12g1_fail("invalid resident borrowed file geometry");
    region={...region,offset,records,bytes};
    manifest={...manifest,input:{...manifest.input,fileRegion:region}};
    boot=Buffer.alloc(16);boot.writeBigUInt64LE(BigInt(offset));boot.writeBigUInt64LE(BigInt(records),8);
  }else if(fileGeometry!==undefined)_r12g1_fail("unexpected resident file geometry");
  if(region?(!Number.isInteger(fileDescriptor)||fileDescriptor<0):fileDescriptor!==undefined)
    _r12g1_fail("resident file descriptor does not match the verified entry");
  let file,identity,child;
  function stableFile(){
    if(!region)return;
    if(file===undefined)_r12g1_fail("resident borrowed file lease closed");
    const now=fstatSync(file,{bigint:true});
    // The immutable owner may unlink the generation while readers
    // retain its descriptor; the inode and its bytes remain addressable.
    if(now.dev!==identity.dev||now.ino!==identity.ino||now.size!==identity.size||
      now.mtimeNs!==identity.mtimeNs||now.ctimeNs!==identity.ctimeNs&&now.nlink===identity.nlink)
      _r12g1_fail("resident borrowed file changed");
    identity=now;
  }
  try{
    if(region){
      // Reopen the supplied descriptor, never its pathname. The caller
      // remains the owner of the original; the resident owns this lease.
      const supplied=fstatSync(fileDescriptor,{bigint:true});
      if(!supplied.isFile())_r12g1_fail("resident borrowed descriptor is not a regular file");
      file=openSync("/proc/self/fd/"+fileDescriptor,constants.O_RDONLY);
      identity=fstatSync(file,{bigint:true});
      if(identity.dev!==supplied.dev||identity.ino!==supplied.ino)_r12g1_fail("resident borrowed descriptor identity changed");
      if(!identity.isFile()||identity.size<BigInt(region.offset)+BigInt(region.bytes))
        _r12g1_fail("resident borrowed file extent");
    }
    const launch=fd=>region?
      spawn("/proc/self/fd/4",[],{stdio:["pipe","pipe","ignore",file,fd],env}):
      spawn("/proc/self/fd/3",[],{stdio:["pipe","pipe","ignore",fd],env});
    child=imageFile===undefined?withNativeImageDescriptor(image,launch):
      withCheckedNativeImageFile(imageFile,manifest.imageHash,manifest.bytes,launch);
  }catch(error){if(file!==undefined)closeSync(file);throw error;}
  const stream=child.stdout[Symbol.asyncIterator]();
  let pending=Buffer.alloc(0),tail=Promise.resolve(),closing,accepting=true,broken,exited;
  const done=new Promise(resolve=>{
    child.once("error",error=>{broken??=error;});
    child.once("close",(status,signal)=>{
      if(file!==undefined){closeSync(file);file=undefined;}
      exited={status,signal};resolve(exited);
    });
  });
  child.stdin.on("error",error=>{broken??=error;});
  if(boot){
    // Queue startup before the first request and close. A failed startup
    // is terminal, exactly like a malformed response frame.
    const startup=new Promise((resolve,reject)=>child.stdin.write(boot,error=>error?reject(error):resolve()));
    tail=startup.then(()=>boot.fill(0),error=>{boot.fill(0);stop(error);});
  }
  function stop(error){
    broken??=error;accepting=false;pending.fill(0);pending=Buffer.alloc(0);
    if(!exited)child.kill("SIGKILL");
    child.stdin.destroy();child.stdout.destroy();
  }
  async function exactBytes(length){
    const out=Buffer.alloc(length);let at=0;
    try{
      while(at<length){
        if(!pending.length){
          const item=await stream.next();
          if(item.done)_r12g1_fail("resident response truncated");
          pending=Buffer.from(item.value.buffer,item.value.byteOffset,item.value.byteLength);
        }
        const n=Math.min(pending.length,length-at);pending.copy(out,at,0,n);
        pending.fill(0,0,n);pending=pending.subarray(n);at+=n;
      }
      return out;
    }catch(error){out.fill(0);throw error;}
  }
  async function exchange(data,extent){
    let timer;
    try{
      if(broken)throw broken;
      if(exited)_r12g1_fail("resident execution has exited");
      stableFile();
      if(timeout!==undefined)timer=setTimeout(()=>stop(new Error("GS deployment: resident request timed out")),timeout);
      try{await new Promise((resolve,reject)=>child.stdin.write(data,error=>error?reject(error):resolve()));}
      finally{data.fill(0);}
      const header=await exactBytes(16),status=header.readBigUInt64LE(0),length=header.readBigUInt64LE(8);
      if(status===3n&&length===0n){stableFile();return {status:3,stdout:Buffer.alloc(0)};}
      if(status!==0n||extent.exact!==undefined&&length!==BigInt(extent.exact)||
        extent.maximum!==undefined&&length>BigInt(extent.maximum))_r12g1_fail("invalid resident response frame");
      const stdout=await exactBytes(Number(length));
      try{stableFile();return {status:0,stdout};}
      catch(error){stdout.fill(0);throw error;}
    }catch(error){stop(error);throw broken??error;}
    finally{data.fill(0);if(timer!==undefined)clearTimeout(timer);}
  }
  function run(input){
    if(!accepting)return Promise.reject(broken??new Error("GS deployment: resident execution is closing"));
    if(!(input instanceof Uint8Array))return Promise.reject(new TypeError("GS deployment: expected resident input bytes"));
    const data=Buffer.from(input);let extent;
    try{extent=residentRequestExtent(manifest,data);}
    catch(error){data.fill(0);return Promise.reject(error);}
    const request=tail.then(()=>exchange(data,extent));
    tail=request.then(()=>{},()=>{});
    return request.then(result=>({release:release&&structuredClone(release),generation,imageHash:manifest.imageHash,...result}));
  }
  function close(){
    if(closing)return closing;
    accepting=false;
    closing=tail.then(async()=>{
      if(!broken){
        child.stdin.end();
        // Successful shutdown is exactly EOF after all completed frames.
        try{if(pending.length||!(await stream.next()).done)_r12g1_fail("unexpected resident trailing response");}
        catch(error){stop(error);}
      }
      const result=await done;
      if(broken)throw broken;
      if(result.status!==0||result.signal!==null)_r12g1_fail("resident execution exited without clean EOF");
      return result;
    });
    return closing;
  }
  function abort(){
    stop(new Error("GS deployment: resident execution aborted"));
    return done;
  }
  return Object.freeze({pid:child.pid,manifest:structuredClone(manifest),run,close,abort,
    assertStable(){
      if(!accepting||exited)throw broken??new Error("GS deployment: resident execution is closed");
      try{stableFile();}catch(error){stop(error);throw error;}
    },
    ...(release===undefined?{}:{release:structuredClone(release),generation})});
}

// --- Merged from src/native-deployment.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Immutable binary objects use the same publication ABI as the native
// journal. Logical names, owners and permissions belong to relations;
// the physical directory is not a second database of logical files.
const geometry=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(binaryGeometryHex,"hex")),
  {env:{memory:new WebAssembly.Memory({initial:0})}}).exports;

const digest=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const _r13g1_fail=message=>{throw Error("GS binary: "+message);};
function sizeOf(value){
  if(typeof value==="string"&&/^(0|[1-9][0-9]*)$/.test(value))value=Number(value);
  if(!natural(value))_r13g1_fail("invalid byte size");
  return value;
}
export class NativeByteRangeError extends Error{
  constructor(size){super("Requested byte range is unsatisfiable");this.size=size;this.name="NativeByteRangeError";}
}
export function resolveNativeByteRange(size,header){
  size=sizeOf(size);
  if(header===undefined)return {start:0,length:size,partial:false};
  const match=typeof header==="string"&&/^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if(!match||(!match[1]&&!match[2]))return {start:0,length:size,partial:false};
  if(size===0)throw new NativeByteRangeError(size);
  const n=BigInt(size);let start,end;
  if(!match[1]){
    const suffix=BigInt(match[2]);
    if(suffix===0n)throw new NativeByteRangeError(size);
    start=suffix>=n?0n:n-suffix;end=n-1n;
  }else{
    start=BigInt(match[1]);end=match[2]?BigInt(match[2]):n-1n;
    if(start>=n||end<start)throw new NativeByteRangeError(size);
    if(end>=n)end=n-1n;
  }
  return {start:Number(start),length:Number(end-start+1n),partial:true};
}

// An authenticated object has one fixed header and independent 64 KiB
// AES-GCM records. Every object uses fresh 256-bit salt-derived keys;
// monotonically numbered record nonces are unique under that data key.
// A separate HKDF key authenticates the complete header (digest/length).
// Neither source bytes nor a plaintext temporary file reaches disk.
const magic=Buffer.from("GSBENC01"),blockBytes=Number(geometry.binary_block_bytes()),tagBytes=Number(geometry.binary_tag_bytes()),
  headerBytes=Number(geometry.binary_header_bytes()),headerBodyBytes=headerBytes-32;
function physicalSize(size){return sizeOf(Number(geometry.binary_physical_bytes(BigInt(size))));}
const blockFloor=offset=>Number(geometry.binary_floor_blocks(BigInt(offset)));
const hashBackends=Object.freeze({
  host:Object.freeze({hash:()=>createHash("sha256"),
    mac:(key,bytes)=>createHmac("sha256",key).update(bytes).digest(),
    hkdf:(master,salt,info)=>Buffer.from(hkdfSync("sha256",master,salt,info,64))}),
  gs:Object.freeze({hash:createNativeSha256,mac:nativeHmacSha256,
    hkdf:(master,salt,info)=>nativeHkdfSha256(master,{salt,info,length:64})})
});
function derive(master,salt,crypto){
  const keys=crypto.hkdf(master,salt,Buffer.from("GS binary authenticated object v1"));
  return {data:keys.subarray(0,32),header:keys.subarray(32)};
}
function recordParameters(index,length){
  const nonce=Buffer.alloc(12),aad=Buffer.alloc(20);nonce.writeBigUInt64BE(BigInt(index),4);
  magic.copy(aad);aad.writeBigUInt64BE(BigInt(index),8);aad.writeUInt32BE(length,16);
  return {nonce,aad};
}
const cipherBackends=Object.freeze({
  host:Object.freeze({
    seal(key,nonce,aad,bytes){
      const cipher=createCipheriv("aes-256-gcm",key,nonce);cipher.setAAD(aad);
      return {ciphertext:Buffer.concat([cipher.update(bytes),cipher.final()]),tag:cipher.getAuthTag()};
    },
    open(key,nonce,aad,bytes,tag){
      const decipher=createDecipheriv("aes-256-gcm",key,nonce);decipher.setAAD(aad);decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(bytes),decipher.final()]);
    }
  }),
  gs:Object.freeze({seal:nativeAes256GcmSeal,open:nativeAes256GcmOpen})
});
function encryptRecord(key,index,bytes,cipher){
  const {nonce,aad}=recordParameters(index,bytes.length),sealed=cipher.seal(key,nonce,aad,bytes);
  return Buffer.concat([sealed.ciphertext,sealed.tag]);
}
function readExact(fd,length,position){
  const buffer=Buffer.allocUnsafe(length);let offset=0;
  while(offset<length){
    const n=readSync(fd,buffer,offset,length-offset,position+offset);
    if(!n)_r13g1_fail("truncated binary object");offset+=n;
  }
  return buffer;
}
function decodeRecord(opened,index){
  const length=Number(geometry.binary_record_length(BigInt(opened.size),BigInt(index)));
  if(length<=0)_r13g1_fail("invalid authenticated block");
  const offset=sizeOf(Number(geometry.binary_record_offset(BigInt(index))));
  const bytes=readExact(opened.fd,length+tagBytes,offset);
  const {nonce,aad}=recordParameters(index,length);
  try{return opened.cipher.open(opened.keys.data,nonce,aad,bytes.subarray(0,length),bytes.subarray(length));}
  catch(error){throw new Error("GS binary: block authentication failed",{cause:error});}
}
function makeHeader(size,hash,salt,keys,crypto){
  const header=Buffer.alloc(headerBytes);magic.copy(header);
  header.writeUInt32LE(blockBytes,8);header.writeBigUInt64LE(BigInt(size),16);
  salt.copy(header,24);Buffer.from(hash,"hex").copy(header,56);
  crypto.mac(keys.header,header.subarray(0,headerBodyBytes)).copy(header,headerBodyBytes);return header;
}
function readHeader(fd,physical,master,hash,crypto){
  if(physical<headerBytes)_r13g1_fail("truncated authenticated header");
  const header=readExact(fd,headerBytes,0);
  if(!header.subarray(0,8).equals(magic)||header.readUInt32LE(8)!==blockBytes||header.readUInt32LE(12)!==0)
    _r13g1_fail("invalid authenticated header");
  const keys=derive(master,header.subarray(24,56),crypto);
  if(!timingSafeEqual(crypto.mac(keys.header,header.subarray(0,headerBodyBytes)),header.subarray(headerBodyBytes)))
    _r13g1_fail("header authentication failed");
  const size=sizeOf(header.readBigUInt64LE(16).toString());
  if(header.subarray(56,88).toString("hex")!==hash||physicalSize(size)!==physical)_r13g1_fail("authenticated object identity or size mismatch");
  return {size,keys};
}
async function writeAll(handle,bytes,position){
  let offset=0;
  while(offset<bytes.length){
    const {bytesWritten}=await handle.write(bytes,offset,bytes.length-offset,position+offset);
    if(!bytesWritten)_r13g1_fail("short binary write");offset+=bytesWritten;
  }
}
// A durable profile prevents opening an encrypted store as plain bytes,
// changing keys implicitly, or mixing incompatible encodings under the
// same content identity. Key material itself is never written here.
function configure(root,key,crypto){
  if(key!==undefined&&(!(key instanceof Uint8Array)||key.byteLength!==32))_r13g1_fail("expected a 256-bit storage key");
  const master=key===undefined?undefined:Buffer.from(key),file=path.join(root,".profile");
  const profile={schema:"gs-code/native-binary-v1",encoding:master?"aes-256-gcm-blocks":"raw",
    ...(master?{keyIdentity:crypto.mac(master,Buffer.from("GS binary store key identity v1")).toString("hex")}:{})};
  const read=()=>{
    let fd;
    try{fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
      const stat=fstatSync(fd);if(!stat.isFile()||stat.size>4096)_r13g1_fail("invalid storage profile");
      return JSON.parse(readFileSync(fd,"utf8"));
    }catch(error){if(error.code==="ENOENT")return;throw error;}finally{if(fd!==undefined)closeSync(fd);}
  };
  let current=read();
  if(!current){
    // Legacy unprofiled data can only be adopted as raw. No implicit
    // conversion of already-published object bytes is performed.
    if(master&&readdirSync(root).some(n=>/^[a-f0-9]{2}$/.test(n))&&!read())_r13g1_fail("unprofiled objects require explicit migration");
    publishFile(root,file,profile);syncDirectory(root);current=read();
  }
  if(!current||current.schema!==profile.schema||current.encoding!==profile.encoding||
    current.keyIdentity!==profile.keyIdentity)_r13g1_fail("storage profile or key mismatch");
  syncDirectory(root); // another opener may have observed its link before fsync
  return master;
}
export function openNativeBinaryStore(directory,{key,cryptoBackend="host",hashBackend=cryptoBackend,cipherBackend=cryptoBackend}={}){
  if(!Object.hasOwn(hashBackends,hashBackend))_r13g1_fail("unknown hash backend");
  if(!Object.hasOwn(cipherBackends,cipherBackend))_r13g1_fail("unknown cipher backend");
  const crypto=hashBackends[hashBackend],cipher=cipherBackends[cipherBackend],root=path.resolve(directory);ensureDirectory(root);
  const master=configure(root,key,crypto);
  function location(hash){
    if(!digest(hash))_r13g1_fail("invalid content identity");
    const dir=path.join(root,hash.slice(0,2));return {dir,file:path.join(dir,hash.slice(2))};
  }
  function acquire(hash,expectedSize){
    const {file}=location(hash),fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      const st=fstatSync(fd);
      if(!st.isFile()||!natural(st.size))_r13g1_fail("not an ordinary binary object");
      const decoded=master?readHeader(fd,st.size,master,hash,crypto):{size:st.size};
      if(expectedSize!==undefined&&decoded.size!==sizeOf(expectedSize))_r13g1_fail("binary size mismatch");
      return {fd,...decoded,physical:st.size,cipher};
    }catch(error){closeSync(fd);throw error;}
  }
  function audit(hash,size){
    const opened=acquire(hash,size),h=crypto.hash();
    try{
      for(let position=0;position<opened.size;position+=blockBytes){
        const bytes=opened.keys?decodeRecord(opened,position/blockBytes):readExact(opened.fd,Math.min(blockBytes,opened.size-position),position);
        h.update(bytes);
      }
      if(h.digest().toString("hex")!==hash||fstatSync(opened.fd).size!==opened.physical)_r13g1_fail("binary checksum mismatch");
      return Object.freeze({hash,size:opened.size});
    }finally{h.close?.();closeSync(opened.fd);}
  }
  async function put(source,{maxBytes=Number.MAX_SAFE_INTEGER,expectedHash,expectedSize}={}){
    maxBytes=sizeOf(maxBytes);
    if(expectedHash!==undefined&&!digest(expectedHash))_r13g1_fail("invalid expected content identity");
    if(expectedSize!==undefined)expectedSize=sizeOf(expectedSize);
    const temporary=path.join(root,".stage-"+randomUUID()),h=crypto.hash();
    const salt=master?randomBytes(32):undefined,keys=salt?derive(master,salt,crypto):undefined;
    const block=keys?Buffer.allocUnsafe(blockBytes):undefined;
    let handle,length=0,used=0,record=0,position=keys?headerBytes:0;
    async function writeRecord(bytes){
      const encoded=encryptRecord(keys.data,record++,bytes,cipher);
      await writeAll(handle,encoded,position);position+=encoded.length;
    }
    try{
      handle=await open(temporary,"wx",0o600);
      const sequence=source instanceof Uint8Array?[source]:source;
      for await(const chunk of sequence){
        if(!(chunk instanceof Uint8Array))_r13g1_fail("expected binary chunks");
        if(chunk.byteLength>maxBytes-length)_r13g1_fail("binary capacity exceeded");
        const bytes=Buffer.from(chunk);h.update(bytes);
        if(keys){
          let offset=0;
          while(offset<bytes.length){
            const n=Math.min(blockBytes-used,bytes.length-offset);
            bytes.copy(block,used,offset,offset+n);offset+=n;used+=n;
            if(used===blockBytes){await writeRecord(block);used=0;}
          }
        }else {await writeAll(handle,bytes,position);position+=bytes.length;}
        length+=bytes.length;
      }
      const hash=h.digest().toString("hex");
      if(expectedHash!==undefined&&hash!==expectedHash)_r13g1_fail("incoming checksum mismatch");
      if(expectedSize!==undefined&&length!==expectedSize)_r13g1_fail("incoming size mismatch");
      if(keys){
        if(used)await writeRecord(block.subarray(0,used));
        if(position!==physicalSize(length))_r13g1_fail("authenticated physical length mismatch");
        await writeAll(handle,makeHeader(length,hash,salt,keys,crypto),0);
      }
      await handle.sync();await handle.close();handle=undefined;
      const {dir,file}=location(hash);ensureDirectory(dir);
      const created=publishStagedFile(dir,file,temporary);
      if(!created){audit(hash,length);syncDirectory(dir);}
      return Object.freeze({hash,size:length,created});
    }finally{
      h.close?.();
      if(handle)await handle.close();
      try{unlinkSync(temporary);}catch(error){if(error.code!=="ENOENT")throw error;}
    }
  }
  function acquireRead(hash,size){
    const opened=acquire(hash,size),actual=opened.size;let owned=true,prepared,preparedIndex;
    function close(){if(owned){owned=false;closeSync(opened.fd);}}
    function validate(range){
      if(!owned)_r13g1_fail("binary descriptor already consumed");
      if(!natural(range.start)||!natural(range.length)||range.start>actual||range.length>actual-range.start)
        _r13g1_fail("invalid binary interval");
    }
    return Object.freeze({hash,size:actual,close,
      // Authenticate the first requested block before a durable view
      // claim. The rest are authenticated lazily before yielding bytes.
      prepare(range){validate(range);if(opened.keys&&range.length){preparedIndex=blockFloor(range.start);prepared=decodeRecord(opened,preparedIndex);}},
      stream(range={start:0,length:actual}){
        validate(range);
        if(!range.length){close();return Readable.from([]);}
        if(!opened.keys){
          const stream=createReadStream(null,{fd:opened.fd,autoClose:true,start:range.start,end:range.start+range.length-1});
          owned=false;return stream;
        }
        owned=false;let closed=false;
        const closeFd=()=>{if(!closed){closed=true;closeSync(opened.fd);}};
        function* records(){
          try{
            const end=range.start+range.length;
            for(let i=blockFloor(range.start);i*blockBytes<end;i++){
              const bytes=i===preparedIndex?prepared:decodeRecord(opened,i);
              yield bytes.subarray(Math.max(0,range.start-i*blockBytes),Math.min(bytes.length,end-i*blockBytes));
            }
          }finally{closeFd();}
        }
        const stream=Readable.from(records(),{objectMode:false,highWaterMark:blockBytes});
        stream.once("close",closeFd);return stream;
      }});
  }
  return Object.freeze({put,acquireRead,audit,
    has(hash){try{return statSync(location(hash).file).isFile();}catch(error){if(error.code==="ENOENT")return false;throw error;}}});
}

// Bind descriptor acquisition and a durable read claim to one revision.
// The host supplies the authenticated action and reference resolver.
export function acquireNativeBinaryRead({store,objects,request,resolve,range}){
  if(Object.hasOwn(request,"expectedRevision"))_r13g1_fail("read acquisition manages its revision");
  const conflict=error=>/^GS relations revision conflict(?:; current revision \d+)?$/.test(error?.message??"");
  for(let rebases=0;;rebases++){
    let descriptor;
    try{
      const observed=store.preview(request),revision=observed.revision;
      const query=options=>store.query({...options,expectedRevision:revision});
      const metadata=resolve(observed.result,query);
      if(!metadata||!digest(metadata.hash))_r13g1_fail("missing binary reference");
      if(metadata.mime!==undefined)validateHeaderValue("Content-Type",metadata.mime);
      descriptor=objects.acquireRead(metadata.hash,metadata.size);
      const interval=resolveNativeByteRange(descriptor.size,range);descriptor.prepare(interval);
      const committed=store.apply({...request,expectedRevision:revision});
      return Object.freeze({descriptor,interval,metadata,revision:committed.revision,result:committed.result});
    }catch(error){
      descriptor?.close();
      if(conflict(error)&&rebases<16)continue;
      throw error;
    }
  }
}

// Thin HTTP streaming boundary. Closing a response destroys its stream
// and descriptor; no file path is reopened after authorization.
export async function serveNativeBinaryRead(response,read){
  const {descriptor,interval,metadata}=read;
  try{
    const filename=String(metadata.name??"file").toWellFormed();
    const encoded=encodeURIComponent(filename).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
    const headers={"Content-Type":metadata.mime||"application/octet-stream",
      "Content-Length":interval.length,"Content-Disposition":"attachment; filename*=UTF-8''"+encoded,
      "Accept-Ranges":"bytes","Cache-Control":"private, no-store","Vary":"Authorization","X-Content-Type-Options":"nosniff"};
    if(interval.partial)headers["Content-Range"]="bytes "+interval.start+"-"+(interval.start+interval.length-1)+"/"+descriptor.size;
    response.writeHead(interval.partial?206:200,headers);
    await pipeline(descriptor.stream(interval),response);
  }finally{descriptor.close();}
}

// --- Merged from src/native-crypto.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// The SHA-256 and HMAC round algorithms are owned by selfhost/sha256.gs.
// This host ABI handles byte transport, message framing and digest state.
// No crypto-library hashing is used by this implementation.
export const nativeSha256SemanticHash=semanticHash;
const _r14_0_blockBytes=64,hashBytes=32,maximumBytes=(1n<<61n)-1n,
  workspaceWords=initialWords.length,messageOffset=16,mutableWords=workspaceWords-64;
const _r14_0_fail=m=>{throw new Error("GS SHA-256: "+m);};
let kernel;
function getKernel(){
  if(kernel)return kernel;
  const memory=new WebAssembly.Memory({initial:1,maximum:1});
  const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new DataView(memory.buffer),raw=new Uint8Array(memory.buffer),scratch=raw.subarray(0,mutableWords*4);
  initialWords.forEach((v,i)=>words.setUint32(i*4,v,true));
  return kernel={run,words,raw,scratch};
}
function bytes(value){
  if(!(value instanceof Uint8Array))_r14_0_fail("expected bytes");
  return Buffer.from(value.buffer,value.byteOffset,value.byteLength);
}
function initial(){return Uint32Array.from(initialWords.slice(0,8));}
function compress(state,data,start,end,mask){
  const {run,words,raw,scratch}=getKernel(),inputOffset=workspaceWords*4,
    blocksPerPage=Math.floor((raw.byteLength-inputOffset)/_r14_0_blockBytes);
  let staged=0;
  try{
    for(let i=0;i<8;i++)words.setUint32(i*4,state[i],true);
    if(mask===undefined){
      for(let at=start;at<end;){
        const count=Math.min(blocksPerPage,(end-at)/_r14_0_blockBytes),size=count*_r14_0_blockBytes;
        staged=Math.max(staged,size);raw.set(data.subarray(at,at+size),inputOffset);
        if(run.sha256_batch(workspaceWords+size/4,0,BigInt(count))!==1)_r14_0_fail("compression did not publish its region");
        at+=size;
      }
    }else{
      for(let at=start;at<end;at+=_r14_0_blockBytes){
        for(let i=0;i<16;i++)words.setUint32((messageOffset+i)*4,data.readUInt32BE(at+4*i),true);
        if(run.sha256_hmac_seed(workspaceWords,0,BigInt(mask))!==1)_r14_0_fail("compression did not publish its region");
      }
    }
    for(let i=0;i<8;i++)state[i]=words.getUint32(i*4,true);
  }finally{scratch.fill(0);raw.fill(0,inputOffset,inputOffset+staged);}
}
function createHashState(state=initial(),total=0n){
  let used=0,finished=false;
  const pending=Buffer.alloc(_r14_0_blockBytes);
  function clear(){pending.fill(0);state.fill(0);used=0;total=0n;finished=true;}
  function update(value){
    if(finished)_r14_0_fail("hash already finalized");
    const data=bytes(value),next=total+BigInt(data.length);
    if(next>maximumBytes)_r14_0_fail("message exceeds SHA-256 bit-length field");
    let at=0;
    try{
      if(used){
        const n=Math.min(_r14_0_blockBytes-used,data.length);
        data.copy(pending,used,0,n);used+=n;at=n;
        if(used===_r14_0_blockBytes){compress(state,pending,0,_r14_0_blockBytes);used=0;pending.fill(0);}
      }
      const end=at+Math.floor((data.length-at)/_r14_0_blockBytes)*_r14_0_blockBytes;
      if(end>at){compress(state,data,at,end);at=end;}
      if(at<data.length){data.copy(pending,0,at);used=data.length-at;}
      total=next;return api;
    }catch(error){clear();throw error;}
  }
  function digest(){
    if(finished)_r14_0_fail("hash already finalized");
    const tail=Buffer.alloc(used<56?64:128),result=Buffer.alloc(hashBytes);
    try{
      pending.copy(tail,0,0,used);tail[used]=128;tail.writeBigUInt64BE(total*8n,tail.length-8);
      compress(state,tail,0,tail.length);
      for(let i=0;i<8;i++)result.writeUInt32BE(state[i],i*4);
      return result;
    }finally{tail.fill(0);clear();}
  }
  const api=Object.freeze({update,digest,close:clear});
  return api;
}
export function createNativeSha256(){return createHashState();}
export function nativeSha256(data){
  const hash=createNativeSha256();
  try{return hash.update(data).digest();}finally{hash.close();}
}
export function createNativeHmacSha256(key){
  const source=bytes(key),normalized=source.length>64?nativeSha256(source):undefined,
    padded=Buffer.alloc(64),inner=initial(),outer=initial();
  let active,finished=false;
  try{
    (normalized??source).copy(padded);
    compress(inner,padded,0,64,0x36363636);
    compress(outer,padded,0,64,0x5c5c5c5c);
    active=createHashState(inner,64n);
  }catch(error){inner.fill(0);outer.fill(0);throw error;}
  finally{normalized?.fill(0);padded.fill(0);}
  function close(){finished=true;active.close();outer.fill(0);}
  function update(data){
    if(finished)_r14_0_fail("HMAC already finalized");
    try{active.update(data);return api;}catch(error){close();throw error;}
  }
  function digest(){
    if(finished)_r14_0_fail("HMAC already finalized");
    let value,final;
    try{
      value=active.digest();final=createHashState(outer,64n);
      return final.update(value).digest();
    }finally{value?.fill(0);final?.close();close();}
  }
  const api=Object.freeze({update,digest,close});
  return api;
}
export function nativeHmacSha256(key,data){
  const hmac=createNativeHmacSha256(key);
  try{return hmac.update(data).digest();}finally{hmac.close();}
}
// HKDF (RFC 5869) uses the same GS HMAC kernel for extraction and expansion.
// A missing salt is the standard 32-byte zero salt.
export function nativeHkdfSha256(ikm,{salt=Buffer.alloc(32),info=Buffer.alloc(0),length}={}){
  if(!Number.isSafeInteger(length)||length<0||length>255*hashBytes)_r14_0_fail("invalid HKDF output extent");
  const context=Buffer.from(bytes(info)),prk=nativeHmacSha256(salt,bytes(ikm)),out=Buffer.alloc(length);
  let previous=Buffer.alloc(0),offset=0;
  try{
    for(let i=1;offset<length;i++){
      const hmac=createNativeHmacSha256(prk);
      let next;
      try{next=hmac.update(previous).update(context).update(Buffer.from([i])).digest();}finally{hmac.close();}
      previous.fill(0);previous=next;
      const count=Math.min(hashBytes,length-offset);next.copy(out,offset,0,count);offset+=count;
    }
    return out;
  }catch(error){out.fill(0);throw error;}
  finally{previous.fill(0);prk.fill(0);}
}


// AES-256-GCM is authored in GS as an owned packed-word kernel. The
// byte adapter only frames public sizes and copies the result. This
// software backend is suitable for differential/portability work; it
// is not yet an independently audited production crypto provider.
export const nativeAesGcmSemanticHash=aesGcmHash;
let gcmKernel;
function getGcmKernel(){
  if(!gcmKernel){
    const memory=new WebAssembly.Memory({initial:1});
    const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(aesGcmHex,"hex")),{env:{memory}}).exports;
    gcmKernel={memory,run,header:Number(run.gcm_header_words()),recordBytes:Number(run.gcm_record_bytes())};
  }
  return gcmKernel;
}
function gcmArena(kernel,count){
  const {memory,run}=kernel,missing=count*4-memory.buffer.byteLength;
  if(missing>0)memory.grow(Math.ceil(missing/65536));
  return {run,words:new Uint32Array(memory.buffer,0,count)};
}
function gcmBytes(value,name){
  if(!(value instanceof Uint8Array))throw new TypeError("GS AES-GCM: expected "+name+" bytes");
  return Buffer.from(value.buffer,value.byteOffset,value.byteLength);
}
function packWords(words,offset,bytes){
  // Padded suffix bytes remain zero; the workspace is cleared before use.
  const full=bytes.length-bytes.length%4;
  for(let at=0;at<full;at+=4)words[offset+at/4]=bytes.readUInt32BE(at);
  if(full<bytes.length){let word=0;for(let i=full;i<bytes.length;i++)word|=bytes[i]<<(24-8*(i-full));words[offset+full/4]=word>>>0;}
}
function unpackWords(words,offset,size){
  const out=Buffer.alloc(size),full=size-size%4;
  for(let at=0;at<full;at+=4)out.writeUInt32BE(words[offset+at/4],at);
  if(full<size){const word=words[offset+full/4];for(let i=full;i<size;i++)out[i]=word>>>(24-8*(i-full));}
  return out;
}
function gcmRecordShape(key,nonce,aad,data,tag,{header,recordBytes}){
  key=gcmBytes(key,"key");nonce=gcmBytes(nonce,"nonce");aad=gcmBytes(aad,"AAD");data=gcmBytes(data,"record");
  const decrypt=tag!==undefined;
  if(decrypt)tag=gcmBytes(tag,"tag");
  if(key.length!==32||nonce.length!==12||(decrypt&&tag.length!==16))
    throw new Error("GS AES-GCM: invalid key, nonce or tag extent");
  if(aad.length>recordBytes||data.length>recordBytes)
    throw new Error("GS AES-GCM: record exceeds compiled region extent");
  const an=aad.length,dn=data.length,ab=Math.ceil(an/16),db=Math.ceil(dn/16),base=header+4*ab,count=base+4*db;
  return {key,nonce,aad,data,tag,decrypt,header,ab,db,an,dn,base,count};
}
function fillGcmRecord(words,{key,nonce,aad,data,tag,decrypt,header,base}){
  words.fill(0);
  packWords(words,0,key);packWords(words,88,nonce);packWords(words,header,aad);packWords(words,base,data);
  if(decrypt)packWords(words,96,tag);
}
function readGcmRecord(words,{base,dn,decrypt},admitted){
  if(!admitted||words[100]!==1)throw new Error("GS AES-GCM: "+(decrypt?"authentication failed":"seal failed"));
  // Both machine projections authenticate ciphertext before running CTR.
  // No caller-visible plaintext is allocated on authentication failure.
  const output=unpackWords(words,base,dn);
  return decrypt?output:{ciphertext:output,tag:unpackWords(words,96,16)};
}
function transformGcm(key,nonce,aad,data,tag){
  const kernel=getGcmKernel(),shape=gcmRecordShape(key,nonce,aad,data,tag,kernel),
    {ab,db,count,decrypt}=shape,{words,run}=gcmArena(kernel,count);
  try{
    fillGcmRecord(words,shape);
    const result=(decrypt?run.aes256_gcm_open:run.aes256_gcm_seal)(count,0,BigInt(ab),BigInt(db),BigInt(shape.an),BigInt(shape.dn));
    return readGcmRecord(words,shape,result===1);
  }finally{words.fill(0);}
}

// The authenticated resident transport uses precisely the same byte
// framing and result projection as the synchronous WASM adapter.
// The owner supplies a verified, serial record transport; all crypto
// arithmetic remains inside its source-owned GS kernel.
export function bindNativeGcmRecordTransport(run,{header,recordBytes}){
  if(typeof run!=="function"||!Number.isSafeInteger(header)||header<104||
    !Number.isSafeInteger(recordBytes)||recordBytes<0)throw new Error("GS AES-GCM: invalid record transport");
  async function execute(key,nonce,aad,data,tag){
    const shape=gcmRecordShape(key,nonce,aad,data,tag,{header,recordBytes}),
      {count,ab,db,decrypt}=shape,frame=Buffer.alloc(48+4*count),
      words=new Uint32Array(frame.buffer,frame.byteOffset+48,count);
    let result;
    try{
      [count,ab,db,shape.an,shape.dn,decrypt?1:0].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      fillGcmRecord(words,shape);
      result=await run(frame);
      if(result.status!==0||!(result.stdout instanceof Uint8Array)||result.stdout.length!==count*4)
        throw new Error("GS AES-GCM: resident record admission failed");
      // A Buffer can begin at an arbitrary byte offset. Decode into the
      // already allocated, aligned request region, not a second word array.
      Buffer.from(result.stdout.buffer,result.stdout.byteOffset,result.stdout.byteLength).copy(frame,48);
      return readGcmRecord(words,shape,true);
    }finally{frame.fill(0);result?.stdout?.fill(0);}
  }
  return Object.freeze({seal:(key,nonce,aad,data)=>execute(key,nonce,aad,data),
    open(key,nonce,aad,ciphertext,tag){
      if(tag===undefined)return Promise.reject(new Error("GS AES-GCM: authentication tag required"));
      return execute(key,nonce,aad,ciphertext,tag);
    }});
}
export function nativeAes256GcmSeal(key,nonce,aad,data){return transformGcm(key,nonce,aad,data);}
export function nativeAes256GcmOpen(key,nonce,aad,ciphertext,tag){
  if(tag===undefined)throw new Error("GS AES-GCM: authentication tag required");
  return transformGcm(key,nonce,aad,ciphertext,tag);
}


// One FIPS 202 permutation supplies all four SHA-3 digests and both XOFs.
// The source owns the state XOR, theta, rho, pi, chi and iota. This byte
// adapter owns the public rate, padding suffix and output framing.
export const nativeKeccakSemanticHash=keccakHash;
const keccakProfiles=Object.freeze({
  "sha3-224":Object.freeze({rate:144,digest:28,suffix:6}),
  "sha3-256":Object.freeze({rate:136,digest:32,suffix:6}),
  "sha3-384":Object.freeze({rate:104,digest:48,suffix:6}),
  "sha3-512":Object.freeze({rate:72,digest:64,suffix:6}),
  "shake128":Object.freeze({rate:168,suffix:31}),
  "shake256":Object.freeze({rate:136,suffix:31})
});
const keccakWords=keccakInitialWords.length,keccakInput=keccakWords-42;
let keccakKernel;
function getKeccakKernel(){
  if(!keccakKernel){
    const memory=new WebAssembly.Memory({initial:1,maximum:1});
    const run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(keccakHex,"hex")),{env:{memory}}).exports;
    const view=new DataView(memory.buffer),arena=new Uint8Array(memory.buffer);
    keccakInitialWords.forEach((v,i)=>view.setUint32(i*4,v,true));
    keccakKernel={run,view,arena};
  }
  return keccakKernel;
}
function keccakTransform(state,data,start,end,rate){
  const {run,view,arena}=getKeccakKernel(),offset=keccakInput*4,
    capacity=Math.floor((arena.byteLength-offset)/rate);
  let staged=0;
  try{
    for(let i=0;i<50;i++)view.setUint32(i*4,state[i],true);
    if(data===undefined){
      if(run.keccak_permute(keccakWords,0)!==1)throw Error("GS Keccak: permutation did not publish");
    }else{
      for(let at=start;at<end;){
        const blocks=Math.min(capacity,(end-at)/rate),size=blocks*rate;
        staged=Math.max(staged,size);arena.set(data.subarray(at,at+size),offset);
        if(run.keccak_absorb_batch(Math.max(keccakWords,keccakInput+size/4),0,BigInt(blocks),BigInt(rate/4))!==1)
          throw Error("GS Keccak: absorption did not publish");
        at+=size;
      }
    }
    for(let i=0;i<50;i++)state[i]=view.getUint32(i*4,true);
  }finally{
    // Keep the generated public tables, erase the private state and input.
    arena.fill(0,0,110*4);arena.fill(0,offset,offset+staged);
  }
}
function createKeccakState(name){
  if(!Object.hasOwn(keccakProfiles,name))throw Error("GS Keccak: unknown standard profile");
  const {rate,digest:extent,suffix}=keccakProfiles[name],state=new Uint32Array(50),pending=Buffer.alloc(rate),
    output=Buffer.alloc(rate);
  let used=0,position=0,phase="absorb";
  function close(){state.fill(0);pending.fill(0);output.fill(0);used=position=0;phase="closed";}
  function update(value){
    if(phase!=="absorb")throw Error("GS Keccak: absorption already finalized");
    const data=bytes(value);let at=0;
    try{
      if(used){
        const n=Math.min(rate-used,data.length);
        data.copy(pending,used,0,n);used+=n;at=n;
        if(used===rate){keccakTransform(state,pending,0,rate,rate);used=0;pending.fill(0);}
      }
      const end=at+Math.floor((data.length-at)/rate)*rate;
      if(end>at){keccakTransform(state,data,at,end,rate);at=end;}
      if(at<data.length){data.copy(pending,0,at);used=data.length-at;}
      return api;
    }catch(error){close();throw error;}
  }
  function snapshotOutput(){
    for(let i=0;i<rate/4;i++)output.writeUInt32LE(state[i],4*i);
  }
  function squeeze(length){
    if(phase==="closed")throw Error("GS Keccak: already closed");
    if(!Number.isSafeInteger(length)||length<0)throw Error("GS Keccak: invalid output extent");
    if(extent!==undefined&&length!==extent)throw Error("GS Keccak: fixed digest extent");
    const out=Buffer.alloc(length);
    try{
      if(phase==="absorb"){
        pending[used]=suffix;pending[rate-1]^=128;
        keccakTransform(state,pending,0,rate,rate);pending.fill(0);used=0;
        snapshotOutput();position=0;phase="squeeze";
      }
      let at=0;
      while(at<length){
        if(position===rate){
          keccakTransform(state,undefined,0,0,rate);snapshotOutput();position=0;
        }
        const n=Math.min(rate-position,length-at);
        output.copy(out,at,position,position+n);at+=n;position+=n;
      }
      if(extent!==undefined)close();
      return out;
    }catch(error){out.fill(0);close();throw error;}
  }
  const api=Object.freeze({update,close,...(extent===undefined?{read:squeeze}:{digest:()=>squeeze(extent)})});
  return api;
}
export function createNativeSha3(bits=256){return createKeccakState("sha3-"+bits);}
export function nativeSha3(data,bits=256){
  const h=createNativeSha3(bits);
  try{return h.update(data).digest();}finally{h.close();}
}
export function createNativeShake(bits=256){return createKeccakState("shake"+bits);}
export function nativeShake(data,length,bits=256){
  const h=createNativeShake(bits);
  try{return h.update(data).read(length);}finally{h.close();}
}


// FIPS 203 packed coefficient kernel. Protocol orchestration below
// composes these operations with the existing source-owned SHA-3/SHAKE.
export const nativeMlKemPolynomialSemanticHash=mlkemPolynomialHash;
let mlkemPolynomialKernel;
function getMlKemPolynomialKernel(){
  if(!mlkemPolynomialKernel){
    const memory=new WebAssembly.Memory({initial:1,maximum:1}),
      run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(mlkemPolynomialHex,"hex")),{env:{memory}}).exports,
      view=new DataView(memory.buffer),arena=new Uint8Array(memory.buffer,0,512*2);
    mlkemInitialWords.forEach((v,i)=>view.setUint16(i*2,v,true));
    mlkemPolynomialKernel={run,view,arena};
  }
  return mlkemPolynomialKernel;
}
function fieldCoefficients(value,limit,ArrayType,name){
  if(!(Array.isArray(value)||value instanceof Uint16Array||value instanceof Uint32Array)||value.length!==256)
    throw Error("GS "+name+" polynomial: expected 256 canonical coefficients");
  const a=new ArrayType(256);
  try{
    for(let i=0;i<a.length;i++){
      const v=value[i];
      if(!Number.isInteger(v)||v<0||v>=limit)throw Error("GS "+name+" polynomial: coefficient outside the field");
      a[i]=v;
    }
    return a;
  }catch(error){a.fill(0);throw error;}
}
// Both FIPS rings share the same packed physical dot-product ABI.
// Operands are canonical private arrays created by the protocol kernels;
// no temporary polynomial or per-column result leaves the GS region.
function packedFieldDot(kernel,operation,initial,width,ArrayType,left,right){
  const count=left.length,base=initial.length,extent=base+512*count;
  if(!count||right.length!==count||extent*width>kernel.view.byteLength)
    throw Error("GS cryptography: invalid field dot-product extent");
  const staging=new Uint8Array(kernel.view.buffer,kernel.view.byteOffset+base*width,512*count*width);
  try{
    for(let column=0;column<count;column++){
      const a=left[column],b=right[column];
      if(a.length!==256||b.length!==256)throw Error("GS cryptography: invalid field operand extent");
      const x=(base+256*column)*width,y=(base+256*(count+column))*width;
      if(width===2)for(let i=0;i<256;i++){
        kernel.view.setUint16(x+2*i,a[i],true);kernel.view.setUint16(y+2*i,b[i],true);
      }else for(let i=0;i<256;i++){
        kernel.view.setUint32(x+4*i,a[i],true);kernel.view.setUint32(y+4*i,b[i],true);
      }
    }
    if(kernel.run[operation](extent,0,BigInt(count))!==1)throw Error("GS cryptography: field dot product did not publish");
    const result=new ArrayType(256);
    if(width===2)for(let i=0;i<256;i++)result[i]=kernel.view.getUint16(i*2,true);
    else for(let i=0;i<256;i++)result[i]=kernel.view.getUint32(i*4,true);
    return result;
  }finally{staging.fill(0);kernel.arena.fill(0);}
}
function mlkemCoefficients(value,limit=3329){return fieldCoefficients(value,limit,Uint16Array,"ML-KEM");}
function mlkemPolynomialOperation(operation,first,second,parameter,limit=3329){
  const a=mlkemCoefficients(first,limit);
  let b,kernel;
  try{
    if(second!==undefined)b=mlkemCoefficients(second);
    kernel=getMlKemPolynomialKernel();
    for(let i=0;i<256;i++){
      kernel.view.setUint16(i*2,a[i],true);
      if(b)kernel.view.setUint16((256+i)*2,b[i],true);
    }
    if(kernel.run[operation](mlkemInitialWords.length,0,...(parameter===undefined?[]:[BigInt(parameter)]))!==1)
      throw Error("GS ML-KEM polynomial: arithmetic did not publish");
    const result=new Uint16Array(256);
    for(let i=0;i<256;i++)result[i]=kernel.view.getUint16(i*2,true);
    return result;
  }finally{a.fill(0);b?.fill(0);kernel?.arena.fill(0);}
}
export function nativeMlKemNtt(poly){return mlkemPolynomialOperation("mlkem_forward",poly);}
export function nativeMlKemInverseNtt(poly){return mlkemPolynomialOperation("mlkem_inverse",poly);}
export function nativeMlKemMultiplyNtts(a,b){
  if(b===undefined)throw Error("GS ML-KEM polynomial: second operand required");
  return mlkemPolynomialOperation("mlkem_multiply_ntts",a,b);
}
export function nativeMlKemPolynomialMultiply(a,b){
  if(b===undefined)throw Error("GS ML-KEM polynomial: second operand required");
  return mlkemPolynomialOperation("mlkem_multiply",a,b);
}


// Standard ML-KEM profiles. The host composition owns fixed protocol
// geometry, public matrix rejection sampling and byte packing; secret
// polynomial arithmetic, rounding, CBD and all hashes execute GS kernels.
// These software implementations have not been independently audited for
// side channels. Entropy comes from the standard host random provider.
const mlkemProfiles=Object.freeze({
  512:Object.freeze({k:2,eta1:3,eta2:2,du:10,dv:4}),
  768:Object.freeze({k:3,eta1:2,eta2:2,du:10,dv:4}),
  1024:Object.freeze({k:4,eta1:2,eta2:2,du:11,dv:5})
});
function mlkemProfile(set){
  if(!Number.isInteger(set)||!Object.hasOwn(mlkemProfiles,set))throw Error("GS ML-KEM: unknown parameter set");
  const p=mlkemProfiles[set];return {...p,ekBytes:384*p.k+32,dkBytes:768*p.k+96,ctBytes:32*(p.du*p.k+p.dv)};
}
function mlkemExtent(value,size,name){
  if(!(value instanceof Uint8Array)||value.length!==size)throw Error("GS ML-KEM: invalid "+name+" extent");
  return Buffer.from(value);
}
function cryptoScope(fn){
  const scratch=new Set(),own=value=>{scratch.add(value);return value;};
  try{return fn(own);}finally{for(const value of scratch)value.fill(0);}
}
function packCoefficients(poly,bits){
  const out=Buffer.alloc(32*bits);let accumulator=0,count=0,at=0;
  for(let i=0;i<256;i++){
    accumulator|=poly[i]<<count;count+=bits;
    while(count>=8){out[at++]=accumulator&255;accumulator>>>=8;count-=8;}
  }
  return out;
}
function unpackCoefficients(data,bits,ArrayType=Uint16Array){
  const poly=new ArrayType(256);let accumulator=0,count=0,at=0;
  for(let i=0;i<256;i++){
    while(count<bits){accumulator|=data[at++]<<count;count+=8;}
    poly[i]=accumulator&((1<<bits)-1);accumulator>>>=bits;count-=bits;
  }
  return poly;
}
function mlkemDecodeVector(data,k,own){
  const result=[];let invalid=0;
  for(let i=0;i<k;i++){
    const p=own(unpackCoefficients(data.subarray(384*i,384*(i+1)),12));
    for(const x of p)invalid|=(3328-x)>>>31;
    result.push(p);
  }
  if(invalid)throw Error("GS ML-KEM: noncanonical encoded field coefficient");
  return result;
}
function mlkemEncodeVector(v,own){return Buffer.concat(v.map(p=>own(packCoefficients(p,12))));}
function mlkemSampleMatrix(rho,i,j){
  const xof=createNativeShake(128),p=new Uint16Array(256);let at=0;
  try{
    xof.update(rho).update(Buffer.from([j,i]));
    while(at<256){
      const block=xof.read(168);
      try{
        for(let n=0;n<168&&at<256;n+=3){
          const a=block[n]|((block[n+1]&15)<<8),b=(block[n+1]>>>4)|(block[n+2]<<4);
          if(a<3329)p[at++]=a;
          if(b<3329&&at<256)p[at++]=b;
        }
      }finally{block.fill(0);}
    }
    return p;
  }catch(error){p.fill(0);throw error;}finally{xof.close();}
}
function mlkemSampleNoise(seed,nonce,eta,own){
  const prf=createNativeShake(256);
  let raw;
  try{
    raw=prf.update(seed).update(Buffer.from([nonce])).read(64*eta);
    const input=own(new Uint16Array(256));input.set(raw);
    return own(mlkemPolynomialOperation("mlkem_noise",own(new Uint16Array(256)),input,eta));
  }finally{raw?.fill(0);prf.close();}
}
function mlkemVectorProduct(k,left,right,own){
  const row=Array.from({length:k},(_,j)=>left(j));
  return own(packedFieldDot(getMlKemPolynomialKernel(),"mlkem_dot",mlkemInitialWords,2,Uint16Array,row,right));
}
function mlkemCompress(p,bits,own){
  return own(mlkemPolynomialOperation("mlkem_compress_poly",p,undefined,bits));
}
function mlkemDecompress(p,bits,own){
  return own(mlkemPolynomialOperation("mlkem_decompress_poly",p,undefined,bits,1<<bits));
}
function mlkemEncryptionKey(ek,p,own){
  return {t:mlkemDecodeVector(ek,p.k,own),rho:ek.subarray(384*p.k)};
}
function mlkemPkeEncrypt(ek,m,r,p,own){
  const {t,rho}=mlkemEncryptionKey(ek,p,own),y=[],e1=[];
  for(let i=0;i<p.k;i++)y.push(own(nativeMlKemNtt(mlkemSampleNoise(r,i,p.eta1,own))));
  for(let i=0;i<p.k;i++)e1.push(mlkemSampleNoise(r,p.k+i,p.eta2,own));
  const e2=mlkemSampleNoise(r,2*p.k,p.eta2,own),encoded=[];
  for(let i=0;i<p.k;i++){
    const product=mlkemVectorProduct(p.k,j=>own(mlkemSampleMatrix(rho,j,i)),y,own);
    const u=own(mlkemPolynomialOperation("mlkem_poly_add",own(nativeMlKemInverseNtt(product)),e1[i]));
    encoded.push(own(packCoefficients(mlkemCompress(u,p.du,own),p.du)));
  }
  const product=mlkemVectorProduct(p.k,j=>t[j],y,own),v0=own(nativeMlKemInverseNtt(product));
  const v1=own(mlkemPolynomialOperation("mlkem_poly_add",v0,e2));
  const message=mlkemDecompress(own(unpackCoefficients(m,1)),1,own);
  const v=own(mlkemPolynomialOperation("mlkem_poly_add",v1,message));
  encoded.push(own(packCoefficients(mlkemCompress(v,p.dv,own),p.dv)));
  return Buffer.concat(encoded);
}
function mlkemPkeDecrypt(secret,c,p,own){
  const s=mlkemDecodeVector(secret,p.k,own),u=[];
  for(let i=0;i<p.k;i++){
    const start=32*p.du*i,decoded=own(unpackCoefficients(c.subarray(start,start+32*p.du),p.du));
    u.push(own(nativeMlKemNtt(mlkemDecompress(decoded,p.du,own))));
  }
  const v=mlkemDecompress(own(unpackCoefficients(c.subarray(32*p.du*p.k),p.dv)),p.dv,own);
  const product=mlkemVectorProduct(p.k,j=>s[j],u,own);
  const w=own(mlkemPolynomialOperation("mlkem_poly_sub",v,own(nativeMlKemInverseNtt(product))));
  return packCoefficients(mlkemCompress(w,1,own),1);
}
// The seed is the owner's 64-byte d||z. This deterministic entry
// supports reproducible key import and independent conformance vectors.
export function nativeMlKemKeyGenFromSeed(seed,set=768){
  const p=mlkemProfile(set);
  return cryptoScope(own=>{
    const dz=own(mlkemExtent(seed,64,"key seed")),input=own(Buffer.concat([dz.subarray(0,32),Buffer.from([p.k])])),
      expanded=own(nativeSha3(input,512)),rho=expanded.subarray(0,32),sigma=expanded.subarray(32),s=[],e=[],t=[];
    for(let i=0;i<p.k;i++)s.push(own(nativeMlKemNtt(mlkemSampleNoise(sigma,i,p.eta1,own))));
    for(let i=0;i<p.k;i++)e.push(own(nativeMlKemNtt(mlkemSampleNoise(sigma,p.k+i,p.eta1,own))));
    for(let i=0;i<p.k;i++){
      const product=mlkemVectorProduct(p.k,j=>own(mlkemSampleMatrix(rho,i,j)),s,own);
      t.push(own(mlkemPolynomialOperation("mlkem_poly_add",product,e[i])));
    }
    const publicKey=Buffer.concat([own(mlkemEncodeVector(t,own)),rho]);
    const privateKey=Buffer.concat([own(mlkemEncodeVector(s,own)),publicKey,own(nativeSha3(publicKey)),dz.subarray(32)]);
    return {publicKey,privateKey};
  });
}
export function nativeMlKemKeyGen(set=768){
  const seed=randomBytes(64);
  try{return nativeMlKemKeyGenFromSeed(seed,set);}finally{seed.fill(0);}
}
// Deterministic encapsulation is exposed for test-vector reproduction.
export function nativeMlKemEncapsulateFromSeed(publicKey,entropy,set=768){
  const p=mlkemProfile(set);
  return cryptoScope(own=>{
    const ek=own(mlkemExtent(publicKey,p.ekBytes,"public key")),m=own(mlkemExtent(entropy,32,"encapsulation entropy"));
    const expanded=own(nativeSha3(own(Buffer.concat([m,own(nativeSha3(ek))])),512));
    const ciphertext=mlkemPkeEncrypt(ek,m,expanded.subarray(32),p,own);
    return {ciphertext,sharedSecret:Buffer.from(expanded.subarray(0,32))};
  });
}
export function nativeMlKemEncapsulate(publicKey,set=768){
  const entropy=randomBytes(32);
  try{return nativeMlKemEncapsulateFromSeed(publicKey,entropy,set);}finally{entropy.fill(0);}
}
export function nativeMlKemDecapsulate(privateKey,ciphertext,set=768){
  const p=mlkemProfile(set);
  return cryptoScope(own=>{
    const dk=own(mlkemExtent(privateKey,p.dkBytes,"private key")),c=own(mlkemExtent(ciphertext,p.ctBytes,"ciphertext"));
    const secret=dk.subarray(0,384*p.k),ek=dk.subarray(384*p.k,768*p.k+32),
      h=dk.subarray(768*p.k+32,768*p.k+64),z=dk.subarray(768*p.k+64);
    if(!timingSafeEqual(h,own(nativeSha3(ek))))throw Error("GS ML-KEM: private key integrity mismatch");
    const m=own(mlkemPkeDecrypt(secret,c,p,own)),expanded=own(nativeSha3(own(Buffer.concat([m,h])),512));
    const fallback=own(nativeShake(own(Buffer.concat([z,c])),32,256));
    const check=own(mlkemPkeEncrypt(ek,m,expanded.subarray(32),p,own));
    // Constant-time library comparison and mask selection. No rejection
    // flag is returned; this alone is not a whole-runtime timing proof.
    const mask=-Number(timingSafeEqual(c,check)),sharedSecret=Buffer.alloc(32);
    for(let i=0;i<32;i++)sharedSecret[i]=(expanded[i]&mask)|(fallback[i]&~mask);
    return sharedSecret;
  });
}


// The FIPS 204 arithmetic uses the existing owned-record compiler and
// the exact high word of an unsigned multiplication. The pure ML-DSA
// protocol below shares packing, scratch lifetimes and row execution
// with ML-KEM; the host supplies entropy and protocol composition.
export const nativeMlDsaPolynomialSemanticHash=mldsaPolynomialHash;
let mldsaPolynomialKernel;
function getMlDsaPolynomialKernel(){
  if(!mldsaPolynomialKernel){
    const memory=new WebAssembly.Memory({initial:1,maximum:1}),
      run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(mldsaPolynomialHex,"hex")),{env:{memory}}).exports,
      view=new DataView(memory.buffer),arena=new Uint8Array(memory.buffer,0,512*4);
    mldsaInitialWords.forEach((v,i)=>view.setUint32(i*4,v,true));
    mldsaPolynomialKernel={run,view,arena};
  }
  return mldsaPolynomialKernel;
}
function mldsaPolynomialOperation(operation,first,second,parameter){
  const a=fieldCoefficients(first,8380417,Uint32Array,"ML-DSA");
  let b,kernel;
  try{
    if(second!==undefined)b=fieldCoefficients(second,8380417,Uint32Array,"ML-DSA");
    kernel=getMlDsaPolynomialKernel();
    for(let i=0;i<256;i++){
      kernel.view.setUint32(i*4,a[i],true);
      if(b)kernel.view.setUint32((256+i)*4,b[i],true);
    }
    if(kernel.run[operation](mldsaInitialWords.length,0,...(parameter===undefined?[]:[BigInt(parameter)]))!==1)
      throw Error("GS ML-DSA polynomial: arithmetic did not publish");
    if(operation==="mldsa_norm")return kernel.view.getUint32(256*4,true);
    const out=new Uint32Array(256);
    for(let i=0;i<256;i++)out[i]=kernel.view.getUint32(i*4,true);
    return out;
  }finally{a.fill(0);b?.fill(0);kernel?.arena.fill(0);}
}
export function nativeMlDsaNtt(poly){return mldsaPolynomialOperation("mldsa_forward",poly);}
export function nativeMlDsaInverseNtt(poly){return mldsaPolynomialOperation("mldsa_inverse",poly);}
export function nativeMlDsaMultiplyNtts(a,b){
  if(b===undefined)throw Error("GS ML-DSA polynomial: second operand required");
  return mldsaPolynomialOperation("mldsa_multiply_ntts",a,b);
}
export function nativeMlDsaPolynomialMultiply(a,b){
  if(b===undefined)throw Error("GS ML-DSA polynomial: second operand required");
  return mldsaPolynomialOperation("mldsa_multiply",a,b);
}


// FIPS 204 pure ML-DSA. The host composes the source-owned field,
// coefficient transforms and SHAKE kernels. Wire encoding and rejection
// sampling are explicit protocol operations, not host signature calls.
const dsaQ=8380417;
const dsaProfiles=Object.freeze({
  44:Object.freeze({k:4,l:4,eta:2,tau:39,beta:78,gamma1:131072,gamma2:95232,omega:80,challengeBytes:32}),
  65:Object.freeze({k:6,l:5,eta:4,tau:49,beta:196,gamma1:524288,gamma2:261888,omega:55,challengeBytes:48}),
  87:Object.freeze({k:8,l:7,eta:2,tau:60,beta:120,gamma1:524288,gamma2:261888,omega:75,challengeBytes:64})
});
function dsaProfile(set){
  if(!Number.isInteger(set)||!Object.hasOwn(dsaProfiles,set))throw Error("GS ML-DSA: unknown parameter set");
  const p=dsaProfiles[set],etaBits=p.eta===2?3:4,zBits=p.gamma1===131072?18:20,wBits=p.gamma2===95232?6:4;
  return {...p,etaBits,zBits,wBits,pkBytes:32+320*p.k,
    skBytes:128+32*etaBits*(p.l+p.k)+416*p.k,
    sigBytes:p.challengeBytes+32*zBits*p.l+p.omega+p.k};
}
function dsaBytes(value,extent,name){
  if(!(value instanceof Uint8Array)||extent!==undefined&&value.length!==extent)
    throw Error("GS ML-DSA: invalid "+name+" extent");
  return Buffer.from(value);
}
function dsaShake(parts,length){
  const h=createNativeShake(256);
  try{for(const p of parts)h.update(p);return h.read(length);}finally{h.close();}
}
function dsaMessage(tr,message,context){
  const m=bytes(message),ctx=bytes(context);
  if(ctx.length>255)throw Error("GS ML-DSA: context exceeds 255 bytes");
  return dsaShake([tr,Buffer.from([0,ctx.length]),ctx,m],64);
}
function dsaNonce(n){
  if(!Number.isInteger(n)||n<0||n>65535)throw Error("GS ML-DSA: nonce extent exhausted");
  const b=Buffer.alloc(2);b.writeUInt16LE(n);return b;
}
function dsaCanonical(n){return n+(n<0?dsaQ:0);}
function dsaCentered(n){return n>(dsaQ-1)/2?n-dsaQ:n;}
function dsaSampleMatrix(rho,i,j,own){
  const h=createNativeShake(128),out=own(new Uint32Array(256));let at=0;
  try{
    h.update(rho).update(Buffer.from([j,i]));
    while(at<256){
      const block=own(h.read(168));
      for(let n=0;n<168&&at<256;n+=3){
        const x=block[n]|block[n+1]<<8|(block[n+2]&127)<<16;
        if(x<dsaQ)out[at++]=x;
      }
    }
    return out;
  }finally{h.close();}
}
function dsaSampleSmall(seed,nonce,eta,own){
  const h=createNativeShake(256),out=own(new Uint32Array(256));let at=0;
  try{
    h.update(seed).update(dsaNonce(nonce));
    while(at<256){
      const block=own(h.read(136));
      for(const b of block){
        for(const x of [b&15,b>>>4]){
          if(eta===2?x<15:x<9){
            out[at++]=dsaCanonical(eta-(eta===2?x%5:x));
            if(at===256)return out;
          }
        }
      }
    }
    return out;
  }finally{h.close();}
}
function dsaChallenge(seed,tau,own){
  const h=createNativeShake(256),out=own(new Uint32Array(256));
  try{
    h.update(seed);let signs=own(h.read(8)).readBigUInt64LE();
    for(let i=256-tau;i<256;i++){
      let j;do{j=h.read(1)[0];}while(j>i);
      out[i]=out[j];out[j]=(signs&1n)?dsaQ-1:1;signs>>=1n;
    }
    return own(nativeMlDsaNtt(out));
  }finally{h.close();}
}
function dsaMatrix(rho,p,own){
  return Array.from({length:p.k},(_,i)=>Array.from({length:p.l},(_,j)=>dsaSampleMatrix(rho,i,j,own)));
}
function dsaTransform(name,a,own,b,param){return own(mldsaPolynomialOperation(name,a,b,param));}
function dsaAdd(a,b,own){return dsaTransform("mldsa_poly_add",a,own,b);}
function dsaSub(a,b,own){return dsaTransform("mldsa_poly_sub",a,own,b);}
function dsaNtt(a,own){return own(nativeMlDsaNtt(a));}
function dsaInv(a,own){return own(nativeMlDsaInverseNtt(a));}
function dsaProduct(a,b,own){return own(nativeMlDsaMultiplyNtts(a,b));}
function dsaMatrixVector(matrix,v,own){
  const kernel=getMlDsaPolynomialKernel();
  return matrix.map(row=>own(packedFieldDot(kernel,"mldsa_dot",mldsaInitialWords,4,Uint32Array,row,v)));
}
function dsaSignedPack(poly,bound,width,own){
  const values=own(Uint32Array.from(poly,n=>bound-dsaCentered(n)));
  return own(packCoefficients(values,width));
}
function dsaSignedUnpack(data,bound,width,maximum,own){
  const values=own(unpackCoefficients(data,width,Uint32Array));let bad=0;
  for(let i=0;i<256;i++){bad|=(maximum-values[i])>>>31;values[i]=dsaCanonical(bound-values[i]);}
  if(bad)throw Error("GS ML-DSA: noncanonical secret coefficient");
  return values;
}
function dsaPackVector(v,width,own){return own(Buffer.concat(v.map(poly=>own(packCoefficients(poly,width)))));}
function dsaSecret(sk,p,own){
  const rho=sk.subarray(0,32),key=sk.subarray(32,64),tr=sk.subarray(64,128);
  let at=128;
  function vector(count,bound,width,max){
    return Array.from({length:count},()=>{
      const n=32*width,poly=dsaSignedUnpack(sk.subarray(at,at+n),bound,width,max,own);at+=n;return poly;
    });
  }
  const s1=vector(p.l,p.eta,p.etaBits,2*p.eta),s2=vector(p.k,p.eta,p.etaBits,2*p.eta),
    t0=vector(p.k,4096,13,8191);
  return {rho,key,tr,s1:s1.map(a=>dsaNtt(a,own)),s2:s2.map(a=>dsaNtt(a,own)),t0:t0.map(a=>dsaNtt(a,own))};
}
function dsaMask(seed,nonce,p,own){
  const encoded=own(dsaShake([seed,dsaNonce(nonce)],32*p.zBits));
  return dsaSignedUnpack(encoded,p.gamma1,p.zBits,2*p.gamma1-1,own);
}
function dsaNormExceeded(v,bound){
  let bad=0;
  for(const a of v)bad|=mldsaPolynomialOperation("mldsa_norm",a,undefined,bound);
  return bad!==0;
}
function dsaEncodeHints(hints,p,own){
  const out=own(Buffer.alloc(p.omega+p.k));let at=0;
  for(let i=0;i<p.k;i++){
    for(let j=0;j<256;j++)if(hints[i][j]){
      if(at===p.omega)return undefined;
      out[at++]=j;
    }
    out[p.omega+i]=at;
  }
  return out;
}
function dsaDecodeHints(bytes,p,own){
  const h=[];let at=0;
  for(let i=0;i<p.k;i++){
    const end=bytes[p.omega+i];
    if(end<at||end>p.omega)return undefined;
    const poly=own(new Uint32Array(256));let previous=-1;
    for(;at<end;at++){
      const j=bytes[at];if(j<=previous)return undefined;
      poly[j]=1;previous=j;
    }
    h.push(poly);
  }
  for(;at<p.omega;at++)if(bytes[at]!==0)return undefined;
  return h;
}
export function nativeMlDsaKeyGenFromSeed(seed,set=65){
  const p=dsaProfile(set);
  return cryptoScope(own=>{
    const xi=own(dsaBytes(seed,32,"key seed")),expanded=own(dsaShake([xi,Buffer.from([p.k,p.l])],128)),
      rho=expanded.subarray(0,32),noise=expanded.subarray(32,96),key=expanded.subarray(96),
      matrix=dsaMatrix(rho,p,own);
    const s1=Array.from({length:p.l},(_,i)=>dsaSampleSmall(noise,i,p.eta,own)),
      s2=Array.from({length:p.k},(_,i)=>dsaSampleSmall(noise,p.l+i,p.eta,own));
    const product=dsaMatrixVector(matrix,s1.map(a=>dsaNtt(a,own)),own),
      t=product.map((a,i)=>dsaAdd(dsaInv(a,own),s2[i],own)),
      t1=t.map(a=>dsaTransform("mldsa_power_high_poly",a,own)),
      t0=t.map(a=>dsaTransform("mldsa_power_low_poly",a,own));
    const publicKey=Buffer.concat([rho,dsaPackVector(t1,10,own)]),
      tr=own(dsaShake([publicKey],64));
    const privateKey=Buffer.concat([rho,key,tr,
      ...s1.map(a=>dsaSignedPack(a,p.eta,p.etaBits,own)),
      ...s2.map(a=>dsaSignedPack(a,p.eta,p.etaBits,own)),
      ...t0.map(a=>dsaSignedPack(a,4096,13,own))]);
    return {publicKey,privateKey};
  });
}
export function nativeMlDsaKeyGen(set=65){
  const seed=randomBytes(32);
  try{return nativeMlDsaKeyGenFromSeed(seed,set);}finally{seed.fill(0);}
}
export function nativeMlDsaSignFromRandomness(privateKey,message,randomness,set=65,{context=Buffer.alloc(0)}={}){
  const p=dsaProfile(set);
  return cryptoScope(own=>{
    const sk=own(dsaBytes(privateKey,p.skBytes,"private key")),rnd=own(dsaBytes(randomness,32,"signing randomness")),
      secret=dsaSecret(sk,p,own),matrix=dsaMatrix(secret.rho,p,own),
      mu=own(dsaMessage(secret.tr,message,context)),maskSeed=own(dsaShake([secret.key,rnd,mu],64));
    for(let nonce=0;nonce<=65536-p.l;nonce+=p.l){
      const signature=cryptoScope(local=>{
        const y=Array.from({length:p.l},(_,i)=>dsaMask(maskSeed,nonce+i,p,local)),
          w=dsaMatrixVector(matrix,y.map(a=>dsaNtt(a,local)),local).map(a=>dsaInv(a,local)),
          w1=w.map(a=>dsaTransform("mldsa_high_poly",a,local,undefined,p.gamma2)),
          challenge=local(dsaShake([mu,dsaPackVector(w1,p.wBits,local)],p.challengeBytes)),
          c=dsaChallenge(challenge,p.tau,local);
        const z=y.map((a,i)=>dsaAdd(a,dsaInv(dsaProduct(c,secret.s1[i],local),local),local)),
          r=w.map((a,i)=>dsaSub(a,dsaInv(dsaProduct(c,secret.s2[i],local),local),local)),
          low=r.map(a=>dsaTransform("mldsa_low_poly",a,local,undefined,p.gamma2));
        const zBad=dsaNormExceeded(z,p.gamma1-p.beta),rBad=dsaNormExceeded(low,p.gamma2-p.beta);
        if(zBad||rBad)return undefined;
        const ct=secret.t0.map(a=>dsaInv(dsaProduct(c,a,local),local));
        if(dsaNormExceeded(ct,p.gamma2))return undefined;
        const hint=r.map((a,i)=>dsaTransform("mldsa_hint_poly",dsaAdd(a,ct[i],local),local,a,p.gamma2)),
          encoded=dsaEncodeHints(hint,p,local);
        if(encoded===undefined)return undefined;
        return Buffer.concat([challenge,...z.map(a=>dsaSignedPack(a,p.gamma1,p.zBits,local)),encoded]);
      });
      if(signature!==undefined)return signature;
    }
    throw Error("GS ML-DSA: signing nonce extent exhausted");
  });
}
export function nativeMlDsaSign(privateKey,message,set=65,options={}){
  const rnd=randomBytes(32);
  try{return nativeMlDsaSignFromRandomness(privateKey,message,rnd,set,options);}finally{rnd.fill(0);}
}
export function nativeMlDsaVerify(publicKey,message,signature,set=65,{context=Buffer.alloc(0)}={}){
  const p=dsaProfile(set);
  if(!(publicKey instanceof Uint8Array)||publicKey.length!==p.pkBytes||
     !(signature instanceof Uint8Array)||signature.length!==p.sigBytes)return false;
  return cryptoScope(own=>{
    const pk=own(Buffer.from(publicKey)),sig=own(Buffer.from(signature)),rho=pk.subarray(0,32),challenge=sig.subarray(0,p.challengeBytes),
      z=[],t1=[];
    let at=p.challengeBytes;
    for(let i=0;i<p.l;i++){const n=32*p.zBits;z.push(dsaSignedUnpack(sig.subarray(at,at+n),p.gamma1,p.zBits,2*p.gamma1-1,own));at+=n;}
    const h=dsaDecodeHints(sig.subarray(at),p,own);
    if(h===undefined||dsaNormExceeded(z,p.gamma1-p.beta))return false;
    for(let i=0;i<p.k;i++)t1.push(own(unpackCoefficients(pk.subarray(32+320*i,32+320*(i+1)),10,Uint32Array)));
    const matrix=dsaMatrix(rho,p,own),tr=own(dsaShake([pk],64)),mu=own(dsaMessage(tr,message,context)),
      c=dsaChallenge(challenge,p.tau,own),az=dsaMatrixVector(matrix,z.map(a=>dsaNtt(a,own)),own);
    const w1=az.map((a,i)=>{
      const t=dsaNtt(dsaTransform("mldsa_scale_public",t1[i],own),own),
        w=dsaInv(dsaSub(a,dsaProduct(c,t,own),own),own);
      return dsaTransform("mldsa_use_hint_poly",w,own,h[i],p.gamma2);
    });
    const expected=own(dsaShake([mu,dsaPackVector(w1,p.wBits,own)],p.challengeBytes));
    return timingSafeEqual(challenge,expected);
  });
}


// The native SHA protocol owns all padding, HMAC normalization and
// HKDF expansion. The adapter sends one byte frame and receives only
// the verified packed output span; no chaining value crosses the ABI.
export function bindNativeSha256RecordTransport(run,{header,capacityBytes,workspace}){
  if(typeof run!=="function"||!Number.isSafeInteger(header)||header<192||
     !Number.isSafeInteger(capacityBytes)||capacityBytes<4*header||
     !Array.isArray(workspace)||workspace.length!==96)_r14_0_fail("invalid resident SHA transport");
  const seed=Uint32Array.from(workspace);
  async function execute(mode,key,data,info,length){
    key=bytes(key);data=bytes(data);info=bytes(info);
    if(!Number.isSafeInteger(length)||length<0||length>255*hashBytes)
      _r14_0_fail("invalid HKDF output extent");
    const words=n=>Math.ceil(n/4),keyBase=header+words(length),
      dataBase=keyBase+words(key.length),infoBase=dataBase+words(data.length)+8,
      count=infoBase+words(info.length+1);
    if(count*4>capacityBytes)_r14_0_fail("resident SHA record exceeds arena capacity");
    const frame=Buffer.alloc(48+4*count);
    try{
      [count,mode,key.length,data.length,info.length,length].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      for(let i=0;i<seed.length;i++)frame.writeUInt32LE(seed[i],48+4*i);
      key.copy(frame,48+4*keyBase);data.copy(frame,48+4*dataBase);info.copy(frame,48+4*infoBase);
      const result=await run(frame);
      if(result.status!==0||!(result.stdout instanceof Uint8Array)||result.stdout.length!==length){
        result.stdout?.fill(0);_r14_0_fail("resident SHA record admission failed");
      }
      return result.stdout;
    }finally{frame.fill(0);}
  }
  const empty=Buffer.alloc(0);
  return Object.freeze({sha256:data=>execute(0,empty,data,empty,hashBytes),
    hmac:(key,data)=>execute(1,key,data,empty,hashBytes),
    hkdf:(ikm,{salt=empty,info=empty,length}={})=>execute(2,salt,ikm,info,length)});
}


// One deterministic FIPS 203 transaction per record. A sampling quantum
// can be extended by replaying identical input, without exposing any
// intermediate polynomial or changing the rejection distribution.
export function bindNativeMlKemRecordTransport(run,{words,workspace,inputBase,extraBase,initialBudget=8}){
  if(typeof run!=="function"||!Number.isSafeInteger(words)||words<1||
    !Array.isArray(workspace)||workspace.length>inputBase||
    !Number.isSafeInteger(inputBase)||!Number.isSafeInteger(extraBase)||
    inputBase<0||extraBase<inputBase+792||words<extraBase+392||
    !Number.isSafeInteger(initialBudget)||initialBudget<1||initialBudget>0xffffffff)
    throw Error("GS ML-KEM: invalid native record geometry");
  const seed=Uint32Array.from(workspace);
  async function execute(mode,p,input,extra,extent){
    const frame=Buffer.alloc(32+4*words);
    try{
      [words,mode,p.k,initialBudget].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      for(let i=0;i<seed.length;i++)frame.writeUInt32LE(seed[i],32+4*i);
      input.copy(frame,32+4*inputBase);extra?.copy(frame,32+4*extraBase);
      for(let budget=initialBudget;;budget=Math.min(0xffffffff,budget*2)){
        frame.writeBigUInt64LE(BigInt(budget),24);
        const response=await run(frame),out=response.stdout;
        try{
          if(response.status!==0||!Buffer.isBuffer(out)||out.length<4)
            throw Error("GS ML-KEM: native record admission failed");
          const code=out.readUInt32LE();
          if(code===0&&out.length===4+extent)return Buffer.from(out.subarray(4));
          if(code===2&&out.length===4)throw Error("GS ML-KEM: invalid encoded key or private key integrity");
          if(code!==1||out.length!==4)throw Error("GS ML-KEM: invalid native result");
          if(budget===0xffffffff)throw Error("GS ML-KEM: physical sampling quantum exhausted");
        }finally{out?.fill(0);}
      }
    }finally{frame.fill(0);input.fill(0);extra?.fill(0);}
  }
  async function keyGenFromSeed(seed,set=768){
    const p=mlkemProfile(set),input=mlkemExtent(seed,64,"key seed"),
      out=await execute(0,p,input,undefined,p.ekBytes+p.dkBytes);
    try{return {publicKey:Buffer.from(out.subarray(0,p.ekBytes)),privateKey:Buffer.from(out.subarray(p.ekBytes))};}
    finally{out.fill(0);}
  }
  async function encapsulateFromSeed(publicKey,entropy,set=768){
    const p=mlkemProfile(set),input=mlkemExtent(publicKey,p.ekBytes,"public key");let m;
    try{
      m=mlkemExtent(entropy,32,"encapsulation entropy");
      const out=await execute(1,p,input,m,p.ctBytes+32);
      try{return {ciphertext:Buffer.from(out.subarray(0,p.ctBytes)),sharedSecret:Buffer.from(out.subarray(p.ctBytes))};}
      finally{out.fill(0);}
    }finally{input.fill(0);m?.fill(0);}
  }
  async function decapsulate(privateKey,ciphertext,set=768){
    const p=mlkemProfile(set),input=mlkemExtent(privateKey,p.dkBytes,"private key");let c;
    try{c=mlkemExtent(ciphertext,p.ctBytes,"ciphertext");return await execute(2,p,input,c,32);}
    finally{input.fill(0);c?.fill(0);}
  }
  return Object.freeze({keyGenFromSeed,encapsulateFromSeed,decapsulate,
    async keyGen(set=768){const seed=randomBytes(64);try{return await keyGenFromSeed(seed,set);}finally{seed.fill(0);}},
    async encapsulate(publicKey,set=768){const m=randomBytes(32);try{return await encapsulateFromSeed(publicKey,m,set);}finally{m.fill(0);}}});
}


// FIPS 204 pure signatures use a single resident computation, including
// message binding, matrix expansion, rejection attempts and wire output.
// The host only snapshots bytes, supplies entropy and interprets the
// completed result. A sampling retry repeats the identical transaction.
export function bindNativeMlDsaRecordTransport(run,{minWords,capacityBytes,workspace,inputBase,signatureBase,randomBase,messageBase,initialBudget=8}){
  if(typeof run!=="function"||![minWords,capacityBytes,inputBase,signatureBase,randomBase,messageBase,initialBudget].every(Number.isSafeInteger)||
    !Array.isArray(workspace)||workspace.length>inputBase||inputBase<0||
    signatureBase<inputBase+1224||randomBase<signatureBase+1157||messageBase<randomBase+8||
    messageBase!==minWords||capacityBytes<4*minWords||capacityBytes>0xffffffff||
    initialBudget<1||initialBudget>0xffffffff)
    throw Error("GS ML-DSA: invalid native record geometry");
  const seed=Uint32Array.from(workspace),empty=Buffer.alloc(0);
  async function execute(mode,set,input,signature,rnd,message,context,extent){
    let frame;
    try{
      const msg=bytes(message),ctx=bytes(context);
      if(ctx.length>255)throw Error("GS ML-DSA: context exceeds 255 bytes");
      const size=mode===0?0:2+ctx.length+msg.length,
        words=minWords+Math.ceil(size/4);
      if(words*4>capacityBytes||size>4294967231)throw Error("GS ML-DSA: resident record exceeds arena capacity");
      frame=Buffer.alloc(40+4*words);
      [words,mode,set,initialBudget,size].forEach((n,i)=>frame.writeBigUInt64LE(BigInt(n),8*i));
      for(let i=0;i<seed.length;i++)frame.writeUInt32LE(seed[i],40+4*i);
      input.copy(frame,40+4*inputBase);
      signature?.copy(frame,40+4*signatureBase);rnd?.copy(frame,40+4*randomBase);
      if(mode!==0){
        const at=40+4*messageBase;
        frame[at+1]=ctx.length;ctx.copy(frame,at+2);msg.copy(frame,at+2+ctx.length);
      }
      for(let budget=initialBudget;;budget=Math.min(0xffffffff,budget*2)){
        frame.writeBigUInt64LE(BigInt(budget),24);
        const response=await run(frame),out=response.stdout;
        try{
          if(response.status!==0||!Buffer.isBuffer(out)||out.length<4)
            throw Error("GS ML-DSA: native record admission failed");
          const code=out.readUInt32LE();
          if(code===0&&out.length===4+extent)return Buffer.from(out.subarray(4));
          if(code===2&&out.length===4){
            if(mode===2)return undefined;
            throw Error("GS ML-DSA: invalid encoded key");
          }
          if(code===3&&out.length===4&&mode===1)throw Error("GS ML-DSA: signing nonce extent exhausted");
          if(code!==1||out.length!==4)throw Error("GS ML-DSA: invalid native result");
          if(budget===0xffffffff)throw Error("GS ML-DSA: physical sampling quantum exhausted");
        }finally{out?.fill(0);}
      }
    }finally{frame?.fill(0);input.fill(0);signature?.fill(0);rnd?.fill(0);}
  }
  async function keyGenFromSeed(seed,set=65){
    const p=dsaProfile(set),input=dsaBytes(seed,32,"key seed"),
      out=await execute(0,set,input,undefined,undefined,empty,empty,p.pkBytes+p.skBytes);
    try{return {publicKey:Buffer.from(out.subarray(0,p.pkBytes)),privateKey:Buffer.from(out.subarray(p.pkBytes))};}
    finally{out.fill(0);}
  }
  async function signFromRandomness(privateKey,message,randomness,set=65,{context=empty}={}){
    const p=dsaProfile(set),input=dsaBytes(privateKey,p.skBytes,"private key");let rnd;
    try{rnd=dsaBytes(randomness,32,"signing randomness");return await execute(1,set,input,undefined,rnd,message,context,p.sigBytes);}
    finally{input.fill(0);rnd?.fill(0);}
  }
  async function verify(publicKey,message,signature,set=65,{context=empty}={}){
    const p=dsaProfile(set);
    if(!(publicKey instanceof Uint8Array)||publicKey.length!==p.pkBytes||
       !(signature instanceof Uint8Array)||signature.length!==p.sigBytes)return false;
    const input=Buffer.from(publicKey),sig=Buffer.from(signature);
    const out=await execute(2,set,input,sig,undefined,message,context,4);
    if(out===undefined)return false;
    try{
      const value=out.readUInt32LE();
      if(value>1)throw Error("GS ML-DSA: invalid native verification result");
      return value===1;
    }finally{out.fill(0);}
  }
  return Object.freeze({keyGenFromSeed,signFromRandomness,verify,
    async keyGen(set=65){const seed=randomBytes(32);try{return await keyGenFromSeed(seed,set);}finally{seed.fill(0);}},
    async sign(privateKey,message,set=65,options={}){const rnd=randomBytes(32);try{return await signFromRandomness(privateKey,message,rnd,set,options);}finally{rnd.fill(0);}}});
}


// The composed WASM projection uses the exact same source closure and
// byte protocol as the resident ELF. It is an in-process alternative,
// not another implementation of FIPS 203/204.
function composedPackedCrypto(hex,name,arity,capacityBytes){
  if(!Number.isSafeInteger(capacityBytes)||capacityBytes<1||capacityBytes>0xffffffff)
    throw Error("GS cryptography: invalid packed arena capacity");
  const pages=Math.ceil(capacityBytes/65536);
  let memory=new WebAssembly.Memory({initial:pages,maximum:pages}),
    exports=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(hex,"hex")),{env:{memory}}).exports;
  const prefix=name.split("_")[0],constant=n=>{
    if(!exports)throw Error("GS cryptography: packed session closed");
    return Number(exports[prefix+"_"+n]());
  };
  const statusWord=constant("status_word"),startWord=constant("start_word"),lengthWord=constant("length_word"),
    header=8*(1+arity);
  function run(frame){
    if(!exports)throw Error("GS cryptography: packed session closed");
    if(!Buffer.isBuffer(frame)||frame.length<header)throw Error("GS cryptography: invalid packed frame");
    const count=frame.readBigUInt64LE();
    if(count*4n>BigInt(capacityBytes)||count*4n!==BigInt(frame.length-header))
      throw Error("GS cryptography: invalid packed frame extent");
    const size=Number(count)*4,raw=new Uint8Array(memory.buffer,0,size),view=new DataView(memory.buffer,0,size);
    try{
      raw.set(frame.subarray(header));
      const args=Array.from({length:arity},(_,i)=>frame.readBigUInt64LE(8*(i+1)));
      if(exports[name](Number(count),0,...args)!==1||4*(Math.max(statusWord,startWord,lengthWord)+1)>size||
        view.getUint32(4*statusWord,true)!==1)return {status:3,stdout:Buffer.alloc(0)};
      const start=view.getUint32(4*startWord,true),length=view.getUint32(4*lengthWord,true);
      if(start>size||length>size-start)throw Error("GS cryptography: invalid packed output span");
      return {status:0,stdout:Buffer.from(raw.subarray(start,start+length))};
    }finally{raw.fill(0);}
  }
  function close(){
    if(memory)new Uint8Array(memory.buffer).fill(0);
    exports=undefined;memory=undefined;
  }
  return {run,constant,close};
}
export function createNativeComposedMlKem({initialBudget=8}={}){
  // The generated workspace is public. The arena extent is obtained
  // from the same source-owned geometry export used by the ELF path.
  const session=composedPackedCrypto(kemProtocolHex,"kem_protocol",3,65536);
  try{
    const words=session.constant("arena_words"),api=bindNativeMlKemRecordTransport(session.run,{
      words,workspace:kemProtocolWords,inputBase:session.constant("input_base"),
      extraBase:session.constant("extra_base"),initialBudget});
    return Object.freeze({...api,close:session.close});
  }catch(error){session.close();throw error;}
}
export function createNativeComposedMlDsa({capacityBytes=1048576,initialBudget=8}={}){
  const session=composedPackedCrypto(dsaProtocolHex,"dsa_protocol",4,capacityBytes);
  try{
    const api=bindNativeMlDsaRecordTransport(session.run,{capacityBytes,workspace:dsaProtocolWords,
      minWords:session.constant("min_words"),inputBase:session.constant("input_base"),
      signatureBase:session.constant("signature_base"),randomBase:session.constant("random_base"),
      messageBase:session.constant("message_base"),initialBudget});
    return Object.freeze({...api,close:session.close});
  }catch(error){session.close();throw error;}
}

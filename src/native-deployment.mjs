import path from "node:path";
import { createHash, createPublicKey, KeyObject, sign, verify, createHmac, createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, openSync, closeSync, unlinkSync, readSync, fstatSync, fsyncSync, renameSync, constants, createReadStream, statSync, readdirSync } from 'node:fs';
import { tmpdir, hostname, cpus, availableParallelism, release as osRelease } from 'node:os';
import { join, isAbsolute, dirname, resolve } from 'node:path';
import { hashObject } from './snapshot.mjs';
import { compileNative, validateNativeProgram, runNativeProgram } from './native-language.mjs';
import { exportNativeProgramGraph } from './native-program-codec.mjs';
import { openNativeJournal, NativeJournalConflict, publishStagedFile, syncDirectory, ensureDirectory, publishFile } from './native-journal.mjs';
import { compileNativeState, establishNativeState, prepareNativeStateRequest, compileEffectAuthority } from './native-state.mjs';
import { verifyNativeLinuxExecutable } from './native-machine-linux-verify.mjs';
import { verifyNativeLinuxFrontend } from './native-machine-linux-frontend.mjs';
import { nativeMlDsaKeyGenFromSeed, nativeMlDsaSign, nativeMlDsaVerify, bindNativeGcmRecordTransport, bindNativeSha256RecordTransport, bindNativeMlKemRecordTransport, bindNativeMlDsaRecordTransport, createNativeSha256, nativeHmacSha256, nativeHkdfSha256, nativeAes256GcmSeal, nativeAes256GcmOpen } from './native-crypto.mjs';
import { open } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { validateHeaderValue } from 'node:http';
import { kernelHex as binaryGeometryHex } from '../scripts/legacy-archive/generated/native-binary-geometry.mjs';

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

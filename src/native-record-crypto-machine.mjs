// Optional x86-64 hardware projection of an exact, source-owned closure.
// The regular GS record machine remains the feature-independent fallback.
import {createHash} from "node:crypto";
import {nativeDependencies} from "./native-language.mjs";
import {nativeFunctions as gs,semanticHash as templateHash} from "../scripts/legacy-archive/generated/native-x86-crypto.mjs";
import {createLinuxTemplateLinker} from "./native-machine-linux-container.mjs";

function closureIdentity(program,name){
  const byName=new Map(program.functions.map(fn=>[fn.name,fn])),seen=new Set(),pending=[name];
  while(pending.length){
    const id=pending.pop();
    if(seen.has(id))continue;
    const fn=byName.get(id);
    if(!fn||typeof fn.semanticHash!=="string")return undefined;
    seen.add(id);pending.push(...nativeDependencies(fn));
  }
  return createHash("sha256").update(JSON.stringify([...seen].sort().map(id=>[id,byName.get(id).semanticHash]))).digest("hex");
}
const projections=Object.freeze({
  sha256_chain:Object.freeze({algorithm:"sha256",header:96,blockWords:16,identity:gs.crypto_sha_identity(),
    features:Object.freeze(["ssse3","sha"]),probe:gs.crypto_sha_probe,probeBranches:3,
    setup:gs.crypto_sha_setup,loop:gs.crypto_sha_loop,finish:gs.crypto_sha_finish}),
  aes256_ctr_expanded:Object.freeze({algorithm:"aes256-ctr",header:104,blockWords:4,identity:gs.crypto_aes_identity(),
    features:Object.freeze(["ssse3","aes"]),probe:gs.crypto_aes_probe,probeBranches:1,
    setup:gs.crypto_aes_setup,loop:gs.crypto_aes_loop,finish:gs.crypto_aes_finish})
});
// The same existing record ABI admits a variable number of complete
// blocks and partial tails for the authenticated entry. Domain checks
// precede CPUID and every write. Outside the accelerated box, the
// original scalar wrapper retains its exact admission and result.
const gcmProjections=Object.freeze({
  aes256_gcm_seal:gs.crypto_gcm_seal_identity(),
  aes256_gcm_open:gs.crypto_gcm_open_identity(),
  aes256_gcm_record:gs.crypto_gcm_record_identity()
});
function projectGcm(program,fn,kernel,{domains,recordExtent}){
  const identity=gcmProjections[fn.name],combined=fn.name==="aes256_gcm_record";
  if(!identity||closureIdentity(program,fn.name)!==identity||
     fn.parameters.map(p=>p.type).join(",")!==(combined?"ints,int,int,int,int,bool":"ints,int,int,int,int"))return kernel;
  const names=["ab","db","an","dn"],maximum=[4096n,4096n,65536n,65536n],bounds=[];
  for(let i=0;i<4;i++){
    const [a,b]=domains[names[i]].map(BigInt),lo=a<0n?0n:a,hi=b>maximum[i]?maximum[i]:b;
    if(lo>hi)return kernel;
    bounds.push([Number(lo),Number(hi)]);
  }
  const decrypt=fn.name==="aes256_gcm_open",link=createLinuxTemplateLinker(),{emit,mark}=link,
    fallback="scalar",restore="restore",aes="aes",reflect="reflect",multiply="multiply",endian="endian",
    finish="finish",reject="authReject";
  emit(gs.crypto_gcm_guard(),fallback,fallback,fallback);
  for(let i=0;i<4;i++)emit(gs.crypto_gcm_argument(),16+8*i,bounds[i][0],fallback,16+8*i,bounds[i][1],fallback);
  emit(gs.crypto_gcm_geometry(),fallback,fallback,fallback);
  if(combined)emit(gs.crypto_gcm_mode_guard(),fallback);
  emit(gs.crypto_gcm_probe(),restore);
  emit(gs.crypto_gcm_setup(),endian,"nibbleMask","nibbleReverse","polynomial","tailMasks");
  emit(gs.crypto_gcm_pad_aad(),"aadPadded");mark("aadPadded");
  emit(gs.crypto_gcm_pad_data(),"dataPadded");mark("dataPadded");
  emit(gs.crypto_gcm_expand());emit(gs.crypto_gcm_init(),aes,reflect,aes);
  emit(gs.crypto_gcm_aad_head(),"aadDone");
  mark("aadLoop");emit(gs.crypto_gcm_hash_aad(),reflect,multiply,"aadLoop");mark("aadDone");
  function ctr(hash){
    const loop=Symbol(),store=Symbol(),done=Symbol();
    emit(gs.crypto_gcm_data_head(),done);mark(loop);
    emit(gs.crypto_gcm_ctr(),aes,store);mark(store);emit(gs.crypto_gcm_ctr_store());
    if(hash)emit(gs.crypto_gcm_hash_cipher(),reflect,multiply);
    emit(gs.crypto_gcm_data_next(),loop);mark(done);
  }
  if(combined)emit(gs.crypto_gcm_mode(),"open");
  if(!decrypt){
    ctr(true);emit(gs.crypto_gcm_tag(),reflect,multiply,reflect);emit(gs.crypto_gcm_tag_store());
    emit(gs.crypto_gcm_success(),finish);
  }
  if(combined||decrypt){
    if(combined)mark("open");
    emit(gs.crypto_gcm_data_head(),"hashDone");mark("hashLoop");
    emit(gs.crypto_gcm_hash_data(),reflect,multiply,"hashLoop");mark("hashDone");
    emit(gs.crypto_gcm_tag(),reflect,multiply,reflect);
    emit(gs.crypto_gcm_tag_check(),reject);emit(gs.crypto_gcm_rewind());ctr(false);
    emit(gs.crypto_gcm_success(),finish);mark(reject);emit(gs.crypto_gcm_reject());
  }
  mark(finish);emit(gs.crypto_gcm_finish());
  mark(aes);emit(gs.crypto_gcm_aes_block());mark(reflect);emit(gs.crypto_gcm_reflect());
  mark(multiply);emit(gs.crypto_gcm_multiply());
  mark(restore);emit(gs.crypto_probe_restore(),fallback);
  for(const [name,words] of [[endian,gs.crypto_word_endian()],["nibbleMask",gs.crypto_gcm_nibble_mask()],
    ["nibbleReverse",gs.crypto_gcm_reverse_nibbles()],["polynomial",gs.crypto_gcm_polynomial()],["tailMasks",gs.crypto_gcm_tail_masks()]]){
    mark(name);emit(words);
  }
  return attachCrypto(kernel,fn,link,fallback,{algorithm:"aes256-gcm",operation:combined?"record":decrypt?"open":"seal",
    features:["ssse3","aes","pclmulqdq"],closureHash:identity,...(recordExtent===undefined?{}:{recordExtent}),
    admission:Object.fromEntries(names.map((n,i)=>[n,bounds[i]])),authentication:combined?"selected-seal-or-authenticate-before-decryption":decrypt?"before-decryption":"encrypt-then-authenticate"});
}
function attachCrypto(kernel,fn,link,fallback,hardware){
  const scalarOffset=link.offset();
  link.mark(fallback,kernel.entrypoints[fn.name]);link.append(kernel.bytes);
  const bytes=link.finish(),entrypoints=Object.fromEntries(Object.entries(kernel.entrypoints).map(([name,offset])=>[name,offset+scalarOffset]));
  entrypoints[fn.name]=0;
  return {...kernel,bytes,entrypoints,hardware:{...hardware,
    dispatch:"cpuid-with-canonical-scalar-fallback",templateHash,
    hardwareBytes:scalarOffset,scalarEntry:scalarOffset+kernel.entrypoints[fn.name],
    verification:"exact-template-replay-and-region-admission"}};
}
export function projectNativeRecordCrypto(program,fn,kernel,{kind,recordExtent,cryptoAcceleration,domains}){
  if(cryptoAcceleration!=="auto"||kind!=="u32"||fn.resultType!=="ints")return kernel;
  if(Object.hasOwn(gcmProjections,fn.name))return projectGcm(program,fn,kernel,{domains,recordExtent});
  if(recordExtent===undefined||fn.parameters.length!==1||fn.parameters[0].type!=="ints")return kernel;
  const projection=Object.hasOwn(projections,fn.name)?projections[fn.name]:undefined;
  if(!projection||recordExtent<projection.header+projection.blockWords||
    (recordExtent-projection.header)%projection.blockWords!==0||
    closureIdentity(program,fn.name)!==projection.identity)return kernel;
  const blocks=(recordExtent-projection.header)/projection.blockWords,link=createLinuxTemplateLinker(),
    fallback="scalar",restore="restore",loop="loop",endian="endian";
  link.emit(gs.crypto_region_guard(),4*recordExtent,fallback,recordExtent,fallback,fallback);
  link.emit(projection.probe(),...Array(projection.probeBranches).fill(restore));
  link.emit(projection.setup(),endian,blocks);
  link.mark(loop);link.emit(projection.loop(),loop);
  link.emit(projection.finish());
  link.mark(restore);link.emit(gs.crypto_probe_restore(),fallback);
  link.mark(endian);link.emit(gs.crypto_word_endian());
  return attachCrypto(kernel,fn,link,fallback,{algorithm:projection.algorithm,features:projection.features,
    closureHash:projection.identity,blocks,recordExtent});
}

// Source-owned substitution at a closed internal record-call boundary.
// The caller still owns its region and supplies the same typed vector.
// The emitted subroutine is self-contained and can be interned across
// specializations. On fallback it returns the original argument vector,
// allowing the caller to execute its own canonical scalar body.
export function projectNativeRecordInternalCrypto(program,fn,argumentReps){
  if(fn.name!=="sha256_chain_range"||fn.resultType!=="ints"||
     fn.parameters.map(p=>p.type).join(",")!=="ints,int,int"||
     fn.requires.length||closureIdentity(program,fn.name)!==gs.crypto_sha_range_identity())return undefined;
  const reps=argumentReps.slice(1);
  if(reps.length!==2||reps.some(r=>!["s32","u32","i64"].includes(r)))return undefined;
  const link=createLinuxTemplateLinker(),fallback="scalar",restore="restore",loop="loop",endian="endian";
  link.emit(gs.crypto_sha_range_guard(reps[0]==="i64",reps[1]==="i64"),...Array(7).fill(fallback));
  link.emit(gs.crypto_sha_probe(),restore,restore,restore);
  link.emit(gs.crypto_sha_range_setup(),endian);
  link.mark(loop);link.emit(gs.crypto_sha_loop(),loop);
  link.emit(gs.crypto_sha_range_finish());
  link.mark(restore);link.emit(gs.crypto_probe_restore(),fallback);
  link.mark(endian);link.emit(gs.crypto_word_endian());
  // Return the original vector in RDX on fallback. Successful hardware
  // execution returns RDX=0. The caller chooses its own scalar body.
  link.mark(fallback);link.emit(gs.crypto_internal_return());
  const bytes=link.finish();
  return {bytes,stackBytes:8,parameterTypes:[0x7f,0x7f,...reps.map(r=>r==="i64"?0x7e:0x7f)],resultType:0x7f,
    identity:{function:fn.name,algorithm:"sha256",
    closureHash:gs.crypto_sha_range_identity(),features:["ssse3","sha"],argumentReps:reps,
    dispatch:"cpuid-with-canonical-scalar-fallback",bytes:bytes.length}};
}

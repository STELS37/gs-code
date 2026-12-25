import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {createNativeContextQuery} from "../src/native-program-journal.mjs";
import {verifyNativeContextMembership,nativeContextMembershipSchema} from "../src/native-program-journal.mjs";
import {encodeNativeContextMembershipInput,nativeContextMembershipExecutableInput,createNativeContextMembershipRunner} from "../src/native-context-membership-machine.mjs";
import {readContextMembershipProgram,compileContextMembershipWasm,compileContextMembershipExecutable} from "../scripts/build-native-context-membership.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
const native=process.platform==="linux"&&process.arch==="x64";
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==="object"?
  Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash("sha256").update(JSON.stringify(canonical(x))).digest("hex");
let program,wasm,runner;
function checker(){program??=readContextMembershipProgram();wasm??=compileContextMembershipWasm(program);runner??=createNativeContextMembershipRunner(wasm.bytes);return runner;}
function context(count=33,ordinal=count-1){
  const p=compileNative(Array.from({length:count},(_,i)=>`fn f${i}(x:int)->int=x+${i};`).join("\n"),{schema:"gs-code/native-v1"}),
    g=exportNativeProgramGraph(p),objects=new Map(g.objects);
  return createNativeContextQuery().read({...g,revision:0},{indices:[ordinal],includeMembership:true},h=>objects.get(h));
}
function input(c){return encodeNativeContextMembershipInput(c,{expectedRoot:c.root,ordinal:c.functions[0].ordinal});}
function synthetic(count,ordinal){
  const c=structuredClone(context(1));c.functions[0].ordinal=ordinal;c.functionCount=count;
  let depth=0,capacity=32;while(capacity<count){capacity*=32;depth++;}
  let base=0,length=count;const path=[];
  for(let level=depth;level>=0;level--){
    const stride=32**level,index=Math.floor((ordinal-base)/stride),children=Array(Math.ceil(length/stride)).fill("0".repeat(64));
    path.push({level,index,children});const next=base+index*stride;length=Math.min(stride,base+length-next);base=next;
  }
  let hash=c.functions[0].functionHash;const index=[];
  for(const row of path.reverse()){
    row.children[row.index]=hash;const obj={kind:"function-index",level:row.level,children:row.children};hash=digest(obj);index.unshift([hash,obj]);
  }
  c.membership={schema:nativeContextMembershipSchema,program:{kind:"program",schema:"gs-code/native-v1",functionCount:count,functionsRoot:hash},index};
  c.root=digest(c.membership.program);c.semanticHash=c.root;return c;
}
function execute(file,words){
  const r=spawnSync(file,[],{input:nativeContextMembershipExecutableInput(words),env:{PATH:""},timeout:15000,maxBuffer:8*1024*1024});
  assert.equal(r.status,0,String(r.error??r.signal)+r.stderr.toString());assert.equal(r.stdout.length,words.length);
  return {accepted:r.stdout.readUInt32LE(192*4)===1,words:r.stdout};
}

test("GS checker reproduces source builds and authenticates real directory boundaries",()=>{
  const run=checker(),again=compileContextMembershipWasm(program);
  assert.deepEqual(again.bytes,wasm.bytes);
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(wasm.bytes)),[{module:"env",name:"memory",kind:"memory"}]);
  for(const count of [1,2,31,32,33,65,1023,1024,1025]){
    for(const ordinal of new Set([0,Math.floor(count/2),count-1])){
      const c=context(count,ordinal),bytes=input(c),original=Buffer.from(bytes);
      assert.equal(verifyNativeContextMembership(c,{expectedRoot:c.root,requiredIndices:[ordinal]}).status,"authenticated");
      assert.equal(run.verify(bytes),true,`${count}:${ordinal}`);assert.deepEqual(bytes,original);
    }
  }
});

test("GS u32 geometry and decimal root framing cover seven levels without enumerating synthetic directories",()=>{
  const run=checker();
  for(const count of [999999999,1000000000,1073741824,1073741825,2147483648,4294967295]){
    for(const ordinal of [0,31,32,Math.floor(count/2),count-1]){
      const c=synthetic(count,ordinal);
      assert.equal(verifyNativeContextMembership(c,{expectedRoot:c.root}).functions[0].ordinal,ordinal);
      assert.equal(run.verify(input(c)),true,`${count}:${ordinal}`);
    }
  }
  const c=synthetic(4294967296,0);
  assert.throws(()=>input(c),/unsupported program/); // explicit, not truncation
});

test("raw ABI mutations cannot bypass GS hashing or the independently pinned root",t=>{
  const run=checker(),c=context(65,32),bytes=input(c),n=bytes.readUInt32LE(226*4),body=4*(832+258*n),
    size=bytes.readUInt32LE(227*4),positions=[];
  for(let i=200*4;i<208*4;i++)positions.push(i);
  for(let i=224*4;i<228*4;i++)positions.push(i);
  for(let level=0;level<n;level++){
    const word=832+258*level,children=bytes.readUInt32LE((word+1)*4);
    for(let i=word*4;i<(word+2+8*children)*4;i++)positions.push(i);
  }
  for(let i=body;i<body+size;i++)positions.push(i);
  for(const at of positions){
    const changed=Buffer.from(bytes);changed[at]^=1;
    assert.equal(run.verify(changed),false,"accepted mutation at byte "+at);
  }
  t.diagnostic(JSON.stringify({meaningfulByteMutationsRejected:positions.length,bodyBytes:size,pathLevels:n}));
  const forged=structuredClone(c);forged.functions[0].name="forged";
  // Framing does no authentication: the independently running GS kernel
  // rejects altered descriptor bytes without consulting the host checker.
  assert.equal(run.verify(input(forged)),false);
  for(const [word,value] of [[224,0],[225,65],[226,0],[226,8],[227,0],[227,0xffffffff],[832,6],[833,33]]){
    const changed=Buffer.from(bytes);changed.writeUInt32LE(value,word*4);assert.equal(run.verify(changed),false,`${word}:${value}`);
  }
  assert.equal(run.verify(bytes.subarray(0,bytes.length-4)),false);
});

test("untrusted SHA state and canonical scratch cannot choose a different hashing algorithm",()=>{
  const bytes=input(context()),run=checker();
  for(const value of [0,1,0xff]){
    const changed=Buffer.from(bytes);changed.fill(value,0,200*4);changed.fill(value,208*4,224*4);changed.fill(value,256*4,832*4);
    assert.equal(run.verify(changed),true,"scratch initialization failed");
  }
  // Reusing an instance after a rejected request cannot carry validation state.
  const bad=Buffer.from(bytes);bad[200*4]^=1;
  assert.equal(run.verify(bad),false);assert.equal(run.verify(bytes),true);
});

test("GS independently authenticates index paths supplied from the shared canonical cache",()=>{
  const c=context(33),verified=verifyNativeContextMembership(c,{expectedRoot:c.root}),cache=new Map(verified.directoryObjects),
    delta=structuredClone(c);delta.membership.index=[];
  assert.throws(()=>input(delta),/invalid index framing/);
  const packed=encodeNativeContextMembershipInput(delta,{expectedRoot:c.root,ordinal:32,loadKnownObject:key=>cache.get(key)});
  assert.deepEqual(packed,input(c));assert.equal(checker().verify(packed),true);
  const bad=structuredClone(cache),root=delta.membership.program.functionsRoot;
  bad.get(root).children[0]="0".repeat(64); // unselected sibling is still committed by the root
  const altered=encodeNativeContextMembershipInput(delta,{expectedRoot:c.root,ordinal:32,loadKnownObject:key=>bad.get(key)});
  assert.equal(checker().verify(altered),false);
});

test("GS mathematical execution agrees with physical WASM on canonical bytes and invalid pin",()=>{
  checker();const bytes=input(context(1)),words=Array.from({length:bytes.length/4},(_,i)=>BigInt(bytes.readUInt32LE(i*4))),
    result=runNativeProgram(program,"cm_verify",{s:words});
  assert.equal(result[192],1n);assert.equal(result.length,words.length);
  const altered=[...words];altered[200]^=1n;
  assert.equal(runNativeProgram(program,"cm_verify",{s:altered})[192],0n);
  const expected=Buffer.alloc(32);for(let i=0;i<8;i++)expected.writeUInt32BE(Number(result[i]),4*i);
  assert.equal(expected.toString("hex"),context(1).root);
});

test("independently replayed auto and scalar ELF checkers execute without a language runtime",{skip:!native},t=>{
  checker();const dir=mkdtempSync(join(tmpdir(),"gs-membership-native-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for(const cryptoAcceleration of ["auto","scalar"]){
    const artifact=compileContextMembershipExecutable(program,{cryptoAcceleration}),file=join(dir,cryptoAcceleration);
    writeFileSync(file,artifact.image,{mode:0o700});
    assert.deepEqual(verifyNativeLinuxExecutable(program,"cm_verify",artifact.image,artifact.options),artifact.manifest);
    assert.ok(artifact.manifest.runtime.isolation);
    const again=compileContextMembershipExecutable(program,{cryptoAcceleration});assert.deepEqual(again.image,artifact.image);
    for(const c of [context(1),context(33),context(1025,1024),synthetic(4294967295,4294967294)]){
      const bytes=input(c);assert.equal(execute(file,bytes).accepted,true);
      const changed=Buffer.from(bytes);changed[200*4]^=1;assert.equal(execute(file,changed).accepted,false);
    }
    const changed=Buffer.from(artifact.image);changed[changed.length-1]^=1;
    assert.throws(()=>verifyNativeLinuxExecutable(program,"cm_verify",changed,artifact.options));
    const phoff=Number(artifact.image.readBigUInt64LE(32)),phsize=artifact.image.readUInt16LE(54),phcount=artifact.image.readUInt16LE(56),types=[];
    for(let i=0;i<phcount;i++)types.push(artifact.image.readUInt32LE(phoff+i*phsize));
    assert.ok(!types.includes(2)&&!types.includes(3),"no PT_DYNAMIC or PT_INTERP");
    t.diagnostic(JSON.stringify({cryptoAcceleration,imageBytes:artifact.image.length,imageHash:artifact.manifest.imageHash}));
  }
});

test("the ELF runs inside an otherwise empty filesystem with no libraries, Node, Python or shell",{skip:!native||process.getuid?.()!==0},t=>{
  checker();const root=mkdtempSync(join(tmpdir(),"gs-membership-empty-root-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const artifact=compileContextMembershipExecutable(program),file=join(root,"checker");writeFileSync(file,artifact.image,{mode:0o700});
  assert.deepEqual(readdirSync(root),["checker"]);
  for(const accepted of [true,false]){
    const words=input(context(33));if(!accepted)words[200*4]^=1;
    const r=spawnSync("/usr/sbin/chroot",[root,"/checker"],{input:nativeContextMembershipExecutableInput(words),env:{PATH:""},timeout:15000});
    assert.equal(r.status,0,String(r.error??r.signal)+r.stderr.toString());
    assert.equal(r.stdout.readUInt32LE(192*4)===1,accepted);
  }
  assert.deepEqual(readdirSync(root),["checker"]);
});

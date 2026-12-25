import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {compileNativeLinuxFrontend} from "../src/native-machine-linux-frontend.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {manifest as sourceReceipt} from "../scripts/legacy-archive/generated/native-utf8-source-linux.mjs";
import {manifest as linkerReceipt} from "../scripts/legacy-archive/generated/native-elf-scalar-link-linux.mjs";
import {readSelfhostSource} from "../src/selfhost/modules.mjs";
import {linkNativeLinuxScalar} from "../src/native-machine-linux-container.mjs";
import {linuxExecutableDomain} from "../src/native-machine-linux-domain.mjs";
import {renderNativeDeclaration} from "../src/native-source.mjs";

const program=compileNative(readFileSync(new URL("../src/selfhost/utf8.gs",import.meta.url),"utf8"));
const linux=process.platform==="linux"&&process.arch==="x64";
const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const bytes=s=>[...Buffer.from(s,"utf8")];
const numeric=x=>x.map(Number);
const workspace=n=>Array(n).fill(0n);
const model=(name,input,n=6+3*input.length)=>numeric(runNativeProgram(program,name,{s:workspace(n),input}));
function observe(result){
  return {status:result[0],count:result[2],output:result.slice(6,6+result[2])};
}
const malformed=[
  [0x80],[0xbf],[0xc0,0x80],[0xc1,0xbf],[0xc2],[0xc2,0x20],
  [0xe0,0x80,0x80],[0xed,0xa0,0x80],[0xed,0xbf,0xbf],[0xe2,0x82],
  [0xe2,0x28,0xa1],[0xf0,0x80,0x80,0x80],[0xf4,0x90,0x80,0x80],
  [0xf5,0x80,0x80,0x80],[0xff],[0xf0,0x90,0x80],[0x61,0xc2,0x20]
];
const strings=["","ASCII\0","\ufeff","\u007f\u0080\u07ff\u0800\ud7ff\ue000\uffff",
  "\u{10000}\u{10ffff}","Русский 中文 العربية हिन्दी 日本語 🌍","a\u0301\u2028\u2029"];
function compareDecode(input){
  let expected;
  try{expected=units(decoder.decode(Uint8Array.from(input)));}catch{}
  const r=observe(model("utf8_decode",input));
  assert.deepEqual(r,expected===undefined?{status:2,count:0,output:[]}:
    {status:1,count:expected.length,output:expected},String(input));
}
test("GS Unicode transport agrees with strict independent UTF-8 decoding and encoding",()=>{
  for(let b=0;b<256;b++)compareDecode([b]);
  for(const data of malformed)compareDecode(data);
  let state=0x6d2b79f5;
  const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state;};
  const valid=[...strings];
  for(let j=0;j<80;j++){
    const cps=[];
    for(let k=0;k<1+next()%24;k++){
      const c=next()%0x110000;if(c<0xd800||c>0xdfff)cps.push(c);
    }
    valid.push(String.fromCodePoint(...cps));
    compareDecode(Array.from({length:next()%16},()=>next()%256));
  }
  for(const text of valid){
    const input=bytes(text),u=units(text);
    assert.deepEqual(observe(model("utf8_decode",input,6+u.length)),{status:1,count:u.length,output:u});
    assert.deepEqual(observe(model("utf8_encode",u,6+input.length)),{status:1,count:input.length,output:input});
  }
  for(const input of [[0xd800],[0xdc00],[0xd800,65],[65,0xdc00],[0xd800,0xdbff],[-1],[65536]])
    assert.deepEqual(observe(model("utf8_encode",input)),{status:2,count:0,output:[]});
  for(const [name,input,n] of [["utf8_decode",bytes("🌍"),7],["utf8_encode",units("🌍"),9],["utf8_decode",[65],6]])
    assert.deepEqual(observe(model(name,input,n)),{status:3,count:0,output:[]});
});
const word=n=>{const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(n));return b;};
function frame(capacity,words,scalars=[]){
  const data=Buffer.alloc(4*words.length);words.forEach((n,i)=>data.writeUInt32LE(n,i*4));
  return Buffer.concat([word(capacity),word(words.length),...scalars.map(word),data]);
}
function packed(input){
  const buf=Buffer.alloc(Math.ceil(input.length/4)*4);Buffer.from(input).copy(buf);
  return Array.from({length:buf.length/4},(_,i)=>buf.readUInt32LE(i*4));
}
function temp(fn){
  const dir=mkdtempSync(join(tmpdir(),"gs-utf8-"));
  try{return fn(dir);}finally{rmSync(dir,{recursive:true,force:true});}
}
function launch(file,input){
  return spawnSync(file,[],{input,env:{PATH:""},timeout:10000,maxBuffer:1024*1024});
}
test("freestanding GS UTF-8 and UTF-16 executables match the canonical program",{skip:!linux},()=>temp(dir=>{
  for(const name of ["utf8_decode","utf8_encode"]){
    const regionOptions={kind:"u32",zeroOwned:true};
    const a=compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true});
    assert.deepEqual(verifyNativeLinuxExecutable(program,name,a.image,{regionOptions,isolate:true}),a.manifest);
    const file=join(dir,name);writeFileSync(file,a.image,{mode:0o700});
    const cases=strings.map(name==="utf8_decode"?bytes:units).concat(name==="utf8_decode"?malformed:[[0xd800],[0xdc00],[0xd800,65]]);
    for(const input of cases){
      const capacity=6+3*input.length,r=launch(file,frame(capacity,input));
      assert.equal(r.status,0,r.error?.message??String(r.signal));
      assert.equal(r.stdout.length,capacity*4);
      assert.deepEqual(Array.from({length:capacity},(_,i)=>r.stdout.readUInt32LE(i*4)),model(name,input,capacity));
    }
    const short=launch(file,frame(6,[65]));
    assert.equal(short.status,0);assert.equal(short.stdout.readUInt32LE(0),3);assert.equal(short.stdout.readUInt32LE(8),0);
  }
}));
test("native UTF-8 source frame feeds the freestanding compiler directly",{skip:!linux},()=>temp(dir=>{
  const target=bootstrapTargets.find(t=>t.source==="selfhost/utf8.gs"&&t.target==="linux-image");
  assert.ok(target);
  const image=readFileSync(new URL("../src/"+target.output,import.meta.url));
  assert.deepEqual(emitBootstrapTarget(program,target),image);
  assert.deepEqual(verifyNativeLinuxExecutable(program,target.linuxEntry,image,{isolate:true,regionOptions:target.linuxOptions}),sourceReceipt);
  const converter=join(dir,"utf8"),compiler=join(dir,"compiler");
  writeFileSync(converter,image,{mode:0o700});
  const c=compileNativeLinuxFrontend(undefined,{mode:"compiler"});writeFileSync(compiler,c.image,{mode:0o700});
  const source="// Русский 中文 العربية 🌍\nfn unused()->int=0; fn f(x:int)->int=x;";
  const raw=Buffer.from(source,"utf8"),input=frame(10+raw.length,packed(raw),[raw.length,1]);
  const converted=launch(converter,input);
  assert.equal(converted.status,0,converted.error?.message??String(converted.signal));
  assert.equal(converted.stdout.readBigUInt64LE(0),BigInt(source.length));
  assert.equal(converted.stdout.readBigUInt64LE(8),1n);
  assert.deepEqual(Array.from({length:source.length},(_,i)=>converted.stdout.readUInt32LE(16+4*i)),units(source));
  const compiled=launch(compiler,converted.stdout);
  assert.equal(compiled.status,0,compiled.error?.message??String(compiled.signal));
  assert.equal(verifyNativeMachine(compileNative(source),"f",compiled.stdout,{width:64,interpretation:"signed"}).status,"verified");
  for(const data of malformed){
    const bad=launch(converter,frame(10+data.length,packed(data),[data.length,0]));
    assert.equal(bad.status,3,String(data));assert.equal(bad.stdout.length,0);
  }
  const badExtent=launch(converter,frame(20,[65],[5,0]));
  assert.equal(badExtent.status,3);assert.equal(badExtent.stdout.length,0);
  const short=launch(converter,frame(10,[65],[1,0]));
  assert.equal(short.status,3);assert.equal(short.stdout.length,0);
  const linkerTarget=bootstrapTargets.find(t=>t.source==="selfhost/elf-scalar-link.gs"&&t.target==="linux-image");
  const linkerProgram=compileNative(readSelfhostSource(linkerTarget)),
    linkerImage=readFileSync(new URL("../src/"+linkerTarget.output,import.meta.url)),
    linker=join(dir,"linker"),app=join(dir,"app");
  assert.deepEqual(emitBootstrapTarget(linkerProgram,linkerTarget),linkerImage);
  assert.deepEqual(verifyNativeLinuxExecutable(linkerProgram,"elink_scalar",linkerImage,
    {isolate:true,regionOptions:linkerTarget.linuxOptions}),linkerReceipt);
  writeFileSync(linker,linkerImage,{mode:0o700});
  const nativeCompile=(source,ordinal)=>{
    const raw=Buffer.from(source,"utf8"),r=launch(converter,frame(10+raw.length,packed(raw),[raw.length,ordinal]));
    assert.equal(r.status,0,source);
    const compiled=launch(compiler,r.stdout);assert.equal(compiled.status,0,source);return compiled.stdout;
  };
  const link=(code,admission,arity,isolate,capacity=1024)=>{
    const codeWords=packed(code),admissionWords=packed(admission??[]);
    const data=Buffer.alloc(4*(codeWords.length+admissionWords.length));
    [...codeWords,...admissionWords].forEach((n,i)=>data.writeUInt32LE(n,4*i));
    return launch(linker,Buffer.concat([word(capacity),word(codeWords.length),word(admissionWords.length),
      word(arity),word(code.length),word(admission?.length??0),word(isolate?1:0),data]));
  };
  for(let n=0;n<=6;n++){
    const params=Array.from({length:n},(_,i)=>"x"+i+":int");
    const body=n?"x0":"42";
    const source="// Unicode 🌍\nfn f("+params.join(",")+")->int="+body+";";
    const p=compileNative(source),code=nativeCompile(source,0);
    for(const isolate of [false,true]){
      const r=link(code,null,n,isolate);
      assert.equal(r.status,0,String(n));
      assert.deepEqual(r.stdout,linkNativeLinuxScalar(n,code,null,{isolate}));
      assert.equal(verifyNativeLinuxExecutable(p,"f",r.stdout,{isolate}).status,"verified");
      writeFileSync(app,r.stdout,{mode:0o700});
      const v=launch(app,Buffer.concat(Array.from({length:n},()=>word(7))));
      assert.equal(v.status,0);assert.equal(v.stdout.readBigInt64LE(),n?7n:42n);
    }
  }
  const guarded="fn f(x:int)->int requires -100<=x<=100 = x*x;",p=compileNative(guarded),
    {guard}=linuxExecutableDomain(p,"f"),
    guardSource=renderNativeDeclaration(guard.functions[0],{bindings:true,inferReturn:false}),
    admission=nativeCompile(guardSource,0),code=nativeCompile(guarded,0);
  for(const isolate of [false,true]){
    const r=link(code,admission,1,isolate);
    assert.equal(r.status,0);assert.deepEqual(r.stdout,linkNativeLinuxScalar(1,code,admission,{isolate}));
    assert.equal(verifyNativeLinuxExecutable(p,"f",r.stdout,{isolate}).status,"verified");
    writeFileSync(app,r.stdout,{mode:0o700});
    const v=launch(app,word(9));assert.equal(v.status,0);assert.equal(v.stdout.readBigInt64LE(),81n);
    const bad=launch(app,word(101));assert.equal(bad.status,3);assert.equal(bad.stdout.length,0);
  }
  const small=link(code,admission,1,true,11);
  assert.equal(small.status,3);assert.equal(small.stdout.length,0);
}));

test("GS scalar envelope checker independently rejects mutated native ELF bytes",{skip:!linux},()=>temp(dir=>{
  const checkerSource=readFileSync(new URL("../src/selfhost/elf-scalar-check.gs",import.meta.url),"utf8"),
    checkerProgram=compileNative(checkerSource),regionOptions={kind:"u32",zeroOwned:true,
      entryDomains:{size:[0,2147483647],n:[0,6],g:[0,2147483647],c:[1,2147483647]}},
    checker=compileNativeLinuxExecutable(checkerProgram,"efc_verify",{regionOptions,isolate:true}),
    file=join(dir,"checker");
  assert.deepEqual(verifyNativeLinuxExecutable(checkerProgram,"efc_verify",checker.image,{regionOptions,isolate:true}),checker.manifest);
  writeFileSync(file,checker.image,{mode:0o700});
  const run=(image,n,g,c,isolate,size=image.length)=>{
    const r=launch(file,frame(1,packed(image),[size,n,g,c,isolate?1:0]));
    assert.equal(r.status,0,r.error?.message??String(r.signal));
    assert.equal(r.stdout.length,4);return r.stdout.readUInt32LE(0);
  };
  for(const isolate of [false,true])for(const guarded of [false,true])for(let n=0;n<=6;n++){
    const computation=Buffer.from([0x31,0xc0,0xc3]),admission=guarded?Buffer.from([0xb8,1,0,0,0,0xc3]):null,
      image=linkNativeLinuxScalar(n,computation,admission,{isolate}),g=admission?.length??0,c=computation.length,
      prefix=image.length-g-c;
    assert.equal(run(image,n,g,c,isolate),1);
    assert.equal(run(image,n,g,c,isolate,image.length-1),0);
    assert.equal(run(image,(n+1)%7,g,c,isolate),0);
    // The complete independently decoded prefix is exercised, including
    // all ELF header fields, effect-policy bytes and relocation bytes.
    const points=n===6&&guarded&&isolate?Array.from({length:prefix},(_,i)=>i):
      [0,4,16,24,32,64,68,96,104,112,120,168,176,prefix-1];
    for(const i of points){const changed=Buffer.from(image);changed[i]^=1;
      assert.equal(run(changed,n,g,c,isolate),0,"mutated envelope byte "+i);}
    // Envelope checking intentionally does not certify kernel semantics.
    const alteredKernel=Buffer.from(image);alteredKernel[image.length-1]^=1;
    assert.equal(run(alteredKernel,n,g,c,isolate),1);
  }
}));

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {compileNative} from "../src/native-language.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {selfhostSourcePaths,readSelfhostSource,readRegisteredNativeSource} from "../src/selfhost/modules.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {wireSourceModules,wireBootstrapTargets,wireModule,httpModule} from "../src/stdlib/wire-targets.mjs";
import {verifyWireRoundTrip} from "../integration/native-wire/roundtrip.mjs";

test("wire standard library uses canonical dependency closure and registered native targets",()=>{
  assert.deepEqual(selfhostSourcePaths(wireModule),["stdlib/wire.gs"]);
  assert.deepEqual(selfhostSourcePaths(httpModule),["stdlib/wire.gs","stdlib/http.gs"]);
  assert.equal(wireSourceModules.length,2);assert.equal(wireBootstrapTargets.length,8);
  for(const module of wireSourceModules){
    const path=fileURLToPath(new URL("../src/"+module.source,import.meta.url));
    assert.equal(readRegisteredNativeSource(path),readSelfhostSource(module));
  }
  for(const target of wireBootstrapTargets){
    assert.equal(bootstrapTargets.filter(t=>t.output===target.output).length,1);
    const p=compileNative(readSelfhostSource(target)),expected=emitBootstrapTarget(p,target),path=new URL("../src/"+target.output,import.meta.url);
    assert.deepEqual(readFileSync(path,target.binary?undefined:"utf8"),expected,target.output);
    if(target.binary){
      const proof=verifyNativeLinuxExecutable(p,target.linuxEntry,expected,{isolate:true,regionOptions:target.linuxOptions});
      assert.equal(proof.runtime.interpreter,false);assert.equal(proof.runtime.dynamicLinker,false);assert.equal(proof.runtime.libc,false);
    }
  }
});
const sourceCompiler=fileURLToPath(new URL("../src/generated/gs-native-linux.elf",import.meta.url));
test("GS native command compiles wire scalar helpers directly from the real GS file",{
  skip:process.platform!=="linux"||process.arch!=="x64"||!existsSync(sourceCompiler)
},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-wire-selfhost-"));
  try{
    const sourcePath=fileURLToPath(new URL("../src/stdlib/wire.gs",import.meta.url));
    const p=compileNative(readSelfhostSource(wireModule));let observations=0;
    const cases=[
      ["wire_header",[[]],()=>8],
      ["wire_hex_value",Array.from({length:256},(_,i)=>[i]),([c])=>c>=48&&c<=57?c-48:c>=65&&c<=70?c-55:c>=97&&c<=102?c-87:-1],
      ["wire_hex_char",[...Array.from({length:32},(_,i)=>[i%16,Math.floor(i/16)]),...[-1n,-(1n<<63n),16n,(1n<<63n)-1n].flatMap(v=>[[v,0],[v,1]])],([v,mode])=>v<0||v>15?-1:v<10?48+v:(mode?87:55)+v]
    ];
    for(const [entry,samples,expected] of cases){
      const compiled=spawnSync(sourceCompiler,[sourcePath,entry],{env:{PATH:""},timeout:15000,maxBuffer:4*1024*1024});
      assert.equal(compiled.status,0,compiled.stderr?.toString());
      verifyNativeLinuxExecutable(p,entry,compiled.stdout);
      const file=join(dir,entry);writeFileSync(file,compiled.stdout,{mode:0o700});
      for(const sample of samples){
        const input=Buffer.alloc(sample.length*8);sample.forEach((v,i)=>input.writeBigInt64LE(BigInt(v),i*8));
        const r=spawnSync(file,[],{input,env:{PATH:""},timeout:5000});
        assert.equal(r.status,0);assert.equal(r.stdout.length,8);assert.equal(r.stdout.readBigInt64LE(),BigInt(expected(sample)));observations++;
      }
    }
    assert.equal(observations,297);console.log("GS-only scalar compilation observations",observations);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("independent HTTP clients reach GS framing and wire encoding across loopback sockets",{
  skip:process.platform!=="linux"||process.arch!=="x64"
},async()=>{
  const r=await verifyWireRoundTrip();assert.equal(r.requests,6);assert.ok(r.nativeCalls>=16);
  assert.equal(r.observations.filter(o=>o.status===1).length,5);
  assert.equal(r.observations.filter(o=>o.status===2).length,1);
  assert.ok(r.observations.some(o=>o.bodySpans===3&&o.trailers===1));
});

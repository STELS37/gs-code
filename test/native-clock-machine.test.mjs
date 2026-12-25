import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawn,spawnSync} from "node:child_process";
import {once} from "node:events";
import {compileNativeLinuxClockExecutable,verifyNativeLinuxClockExecutable} from "../src/native-machine-linux-clock.mjs";
import {buildDatetimeArtifacts,datetimeClockOperations} from "../scripts/legacy-archive/build-native-datetime.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
let directory,manifest;
before(()=>{if(linux){directory=mkdtempSync(join(tmpdir(),"gs-clock-machine-"));manifest=buildDatetimeArtifacts(directory);}});
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
const file=operation=>join(directory,"gs-clock-"+operation+".elf");
function run(operation,input=Buffer.alloc(0)){
  const result=spawnSync(file(operation),[],{input,env:{PATH:""},timeout:3000});
  assert.equal(result.error,undefined,result.error?.message);assert.equal(result.signal,null);return result;
}
function ns(bytes,offset=0){
  const seconds=bytes.readBigInt64LE(offset),nanoseconds=bytes.readBigInt64LE(offset+8);
  assert.ok(nanoseconds>=0n&&nanoseconds<1000000000n);return seconds*1000000000n+nanoseconds;
}
function timespec(seconds,nanoseconds){
  const bytes=Buffer.alloc(16);bytes.writeBigInt64LE(seconds);bytes.writeBigInt64LE(nanoseconds,8);return bytes;
}
function deadline(value){return timespec(value/1000000000n,value%1000000000n);}

test("GS clock entry plans and shared ELF replay produce reproducible freestanding images",{skip:!linux},()=>{
  assert.equal(manifest.clockArtifacts.length,4);
  for(const operation of datetimeClockOperations){
    const image=readFileSync(file(operation)),verified=verifyNativeLinuxClockExecutable(image,{operation});
    assert.equal(verified.status,"reproduced");assert.equal(verified.runtime.libc,false);
    assert.equal(verified.runtime.interpreter,false);assert.equal(verified.runtime.dynamicLinker,false);
    assert.deepEqual(compileNativeLinuxClockExecutable({operation}).image,image);
    for(const at of [0,image.length-1]){const changed=Buffer.from(image);changed[at]^=1;assert.throws(()=>verifyNativeLinuxClockExecutable(changed,{operation}));}
    const plain=compileNativeLinuxClockExecutable({operation,isolate:false});
    assert.equal(verifyNativeLinuxClockExecutable(plain.image,{operation,isolate:false}).status,"reproduced");
    const path=join(directory,operation+"-plain");writeFileSync(path,plain.image,{mode:0o700});
    const r=spawnSync(path,[],{input:Buffer.alloc(16),env:{PATH:""},timeout:3000});assert.equal(r.status,0);
  }
  assert.throws(()=>compileNativeLinuxClockExecutable({operation:"not-a-clock"}));
  assert.throws(()=>compileNativeLinuxClockExecutable({isolate:"yes"}));
});

test("GS snapshots keep realtime, monotonic and suspend-aware clock domains separate",{skip:!linux},()=>{
  for(let i=0;i<10;i++){
    const monoBefore=process.hrtime.bigint(),wallBefore=BigInt(Date.now())*1000000n;
    const r=run("snapshot");const wallAfter=(BigInt(Date.now())+1n)*1000000n,monoAfter=process.hrtime.bigint();
    assert.equal(r.status,0);assert.equal(r.stdout.length,48);
    const wall=ns(r.stdout),mono=ns(r.stdout,16),boot=ns(r.stdout,32);
    assert.ok(wall>=wallBefore&&wall<wallAfter);assert.ok(mono>=monoBefore&&mono<=monoAfter);assert.ok(boot>=mono);
  }
});

test("GS absolute sleeps return no earlier than their own monotonic or boottime deadline",{skip:!linux},()=>{
  for(const [operation,offset] of [["sleep-monotonic",16],["sleep-boottime",32]]){
    const sample=run("snapshot"),target=ns(sample.stdout,offset)+30000000n;
    const result=run(operation,deadline(target));assert.equal(result.status,0);assert.equal(result.stdout.length,16);
    assert.ok(ns(result.stdout)>=target);
    const past=run(operation,timespec(0n,0n));assert.equal(past.status,0);assert.ok(ns(past.stdout)>0n);
  }
});

test("GS clock input handles fragmented reads, rejects malformed timespecs and returns EOF failures",{skip:!linux},async()=>{
  for(const operation of ["sleep-monotonic","sleep-boottime"]){
    for(const data of [timespec(-1n,0n),timespec(0n,-1n),timespec(0n,1000000000n)]){
      const result=run(operation,data);assert.equal(result.status,3);assert.equal(result.stdout.length,0);
    }
    for(const n of [0,1,8,15]){const result=run(operation,Buffer.alloc(n));assert.equal(result.status,2);assert.equal(result.stdout.length,0);}
  }
  const child=spawn(file("sleep-monotonic"),[],{env:{PATH:""},stdio:["pipe","pipe","pipe"]});
  const closed=once(child,"close"),chunks=[];child.stdout.on("data",chunk=>chunks.push(chunk));
  child.stdin.write(Buffer.alloc(8));await new Promise(resolve=>setTimeout(resolve,5));
  child.stdin.end(Buffer.alloc(8));const [code,signal]=await closed;
  assert.equal(code,0);assert.equal(signal,null);assert.equal(Buffer.concat(chunks).length,16);
});

test("GS kernel-clock to nanosecond UTC pipeline runs with no JavaScript runtime",{skip:!linux},()=>{
  const before=Date.now(),r=spawnSync("/bin/sh",["-c",'"$1" | "$2"',"gs-clock-pipeline",file("calendar-input"),join(directory,"gs-datetime-timespec.elf")],{
    env:{PATH:""},timeout:3000});const after=Date.now();
  assert.equal(r.status,0,r.stderr?.toString());assert.equal(r.error,undefined);
  const text=r.stdout.toString("ascii");assert.match(text,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{9}Z$/);
  assert.ok(Date.parse(text)>=before&&Date.parse(text)<=after);
  for(const [seconds,nanoseconds,expected] of [[0n,1n,"1970-01-01T00:00:00.000000001Z"],
    [-1n,999999999n,"1969-12-31T23:59:59.999999999Z"],
    [-62167219200n,123456789n,"0000-01-01T00:00:00.123456789Z"],
    [253402300799n,999999999n,"9999-12-31T23:59:59.999999999Z"]]){
    const input=Buffer.alloc(24);input.writeBigUInt64LE(40n);input.writeBigInt64LE(seconds,8);input.writeBigInt64LE(nanoseconds,16);
    const formatted=spawnSync(join(directory,"gs-datetime-timespec.elf"),[],{input,env:{PATH:""},timeout:3000});
    assert.equal(formatted.status,0);assert.equal(formatted.stdout.toString(),expected);
  }
});

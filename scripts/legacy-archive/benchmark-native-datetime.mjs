#!/usr/bin/env node
// Measurement harness only. Both implementations use the current GS compiler
// and the same freestanding resident executable ABI.
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir,cpus} from "node:os";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {datetimeSource,datetimeTargets,datetimeCompileOptions} from "./build-native-datetime.mjs";

const [baselinePath,countArg="8192",roundsArg="7"]=process.argv.slice(2);
if(!baselinePath)throw new Error("Usage: node scripts/benchmark-native-datetime.mjs BASELINE_DATETIME.gs [COUNT] [ROUNDS]");
assert.equal(process.platform,"linux");assert.equal(process.arch,"x64");
const count=Number(countArg),rounds=Number(roundsArg);
assert.ok(Number.isSafeInteger(count)&&count>1);
assert.ok(Number.isSafeInteger(rounds)&&rounds>=3&&rounds%2===1);
const sources=[readFileSync(baselinePath,"utf8")+"\n"+readFileSync(new URL("../examples/native-deadline.gs",import.meta.url),"utf8"),datetimeSource()];
const programs=sources.map(source=>compileNative(source));
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const first=Date.UTC(1900,0,1),last=Date.UTC(9999,11,31,23,59,59,999);
const values=Array.from({length:count},(_,i)=>first+Math.floor(i/(count-1)*(last-first)));
const texts={iso:values.map(ms=>new Date(ms).toISOString()),http:values.map(ms=>new Date(ms).toUTCString())};
const dir=mkdtempSync(join(tmpdir(),"gs-datetime-benchmark-"));
function request(target,ms,text){
  const data=target.inputRegions?Buffer.from(text,"ascii"):Buffer.alloc(0);
  const b=Buffer.alloc(8*(1+target.inputRegions+target.scalars.length)+4*data.length);
  let at=0;
  b.writeBigUInt64LE(BigInt(target.workspace),at);at+=8;
  if(target.inputRegions){b.writeBigUInt64LE(BigInt(data.length),at);at+=8;}
  if(target.scalars.length){b.writeBigInt64LE(BigInt(ms),at);at+=8;}
  data.forEach((byte,i)=>b.writeInt32LE(byte,at+i*4));
  return b;
}
function check(target,output,expected){
  let at=0;
  for(let i=0;i<count;i++){
    assert.ok(at+16<=output.length);
    assert.equal(output.readBigUInt64LE(at),0n);
    const n=Number(output.readBigUInt64LE(at+8));at+=16;
    assert.ok(at+n<=output.length);
    if(target.inputRegions){
      assert.equal(n,64);assert.equal(output.readInt32LE(at),1);
      const got=BigInt(output.readInt32LE(at+4))*86400000n+
        BigInt(output.readInt32LE(at+8))*1000n+BigInt(output.readInt32LE(at+12))/1000000n;
      assert.equal(got,BigInt(Date.parse(expected[i])));
    }else{
      assert.equal(n,expected[i].length);
      assert.equal(output.toString("ascii",at,at+n),expected[i]);
    }
    at+=n;
  }
  assert.equal(at,output.length);
}
try{
  const results=[];
  for(const name of ["format","parse","http-format","http-parse"]){
    const target=datetimeTargets.find(t=>t.name===name),options=datetimeCompileOptions(target,{residentCapacity:65536});
    const expected=texts[name.startsWith("http-")?"http":"iso"];
    const input=Buffer.concat(values.map((ms,i)=>request(target,ms,expected[i])));
    const builds=programs.map((program,i)=>{
      const artifact=compileNativeLinuxExecutable(program,target.entry,options);
      assert.deepEqual(verifyNativeLinuxExecutable(program,target.entry,artifact.image,options),artifact.manifest);
      const file=join(dir,name+"-"+i+".elf");writeFileSync(file,artifact.image,{mode:0o700});
      return {file,imageBytes:artifact.image.length,imageSha256:hash(artifact.image),samplesMs:[]};
    });
    function run(index){
      const start=performance.now();
      const result=spawnSync(builds[index].file,[],{input,env:{PATH:"",TZ:"Pacific/Honolulu"},maxBuffer:Math.max(1048576,count*96),timeout:120000});
      const ms=performance.now()-start;
      assert.equal(result.error,undefined,result.error?.message);assert.equal(result.signal,null);assert.equal(result.status,0,result.stderr?.toString());
      return {ms,bytes:result.stdout};
    }
    const a=run(0),b=run(1);check(target,a.bytes,expected);check(target,b.bytes,expected);assert.deepEqual(a.bytes,b.bytes);
    for(let i=0;i<rounds;i++)for(const index of i%2?[1,0]:[0,1]){
      const sample=run(index);assert.deepEqual(sample.bytes,a.bytes);builds[index].samplesMs.push(sample.ms);
    }
    const variants=builds.map(({file,...build})=>({...build,medianMs:median(build.samplesMs)}));
    results.push({name,count,outputSha256:hash(a.bytes),inputBytes:input.length,outputBytes:a.bytes.length,
      baseline:variants[0],candidate:variants[1],speedup:variants[0].medianMs/variants[1].medianMs});
  }
  console.log(JSON.stringify({schema:"gs-code/native-datetime-benchmark-v1",cpu:cpus()[0]?.model,platform:process.platform,arch:process.arch,
    count,rounds,sourceSha256:sources.map(hash),method:"alternating resident process batches; wall time includes process startup and I/O; compilation, input creation and oracle checks excluded",results},null,2));
}finally{rmSync(dir,{recursive:true,force:true});}

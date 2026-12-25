import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {readSelfhostSource} from '../src/selfhost/modules.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
const program=compileNative(readSelfhostSource({source:'../examples/native-json/sum.gs',dependencies:['selfhost/json-integer.gs']}).replace(/^import\s+std\/[^\n]*\n?/gm,''));
function packed(raw){const data=Buffer.alloc(Math.ceil(raw.length/4)*4);raw.copy(data);return Array.from({length:data.length/4},(_,i)=>data.readInt32LE(4*i));}
function model(source,capacity=16+10*(Buffer.byteLength(source)+1),fill=0){const raw=Buffer.from(source);return runNativeProgram(program,'json_sum',{s:Array(capacity).fill(BigInt(fill)),input:packed(raw),n:raw.length}).map(Number);}
const output=result=>Buffer.from(result.slice(result[1],result[1]+result[2])).toString('ascii');
const pairs=[[0n,0n],[1n,2n],[-1n,2n],[1n,-2n],[-1n,-2n],[65535n,1n],[1n,-65536n],
  [9007199254740993n,-1n],[-1n,9007199254740993n],[9007199254740993n,-9007199254740993n],[-(1n<<63n),-1n],[(1n<<64n)-1n,1n]];
const bad=['','null','1','{}','[]','[1]','[1,2,3]','[true,2]','[1,null]','["1",2]','[[],2]','[{},2]','[1.0,2]','[1,2e0]','[01,2]','[1,2,]'];
test('one GS application parses, adds and renders JSON without a host numeric or object representation',()=>{
  for(const [a,b] of pairs){const source=`[${a},${b}]`,r=model(source,undefined,123456);assert.equal(r[0],1,source);assert.equal(output(r),(a+b).toString(),source);}
  assert.equal(output(model(' \n [ -0 , 0 ] \r\t')),'0');
  for(const source of bad){const r=model(source);assert.equal(r[0],2,source);assert.equal(r[2],0);}
  for(const capacity of [0,1,15,16,45]){const r=model('[1,2]',capacity);assert.equal(r.length,capacity);if(capacity)assert.equal(r[0],3);if(capacity>2)assert.equal(r[2],0);}
});
test('GS application preserves its caller-owned arena contract',async()=>{
  const v=await createNativeVerifier({solver:'native'});try{const p=await v.checkProgram(program),entry=p.functions.find(f=>f.name==='json_sum');assert.equal(entry.status,'proven');assert.equal(entry.callSafety,'proven');}finally{await v.close();}
});
test('single freestanding ELF handles JSON exact arithmetic, carry/borrow, asymmetric operand widths and 4096-bit values',{skip:process.platform!=='linux'||process.arch!=='x64'},()=>{
  const options={regionOptions:{kind:'s32',zeroOwned:true},isolate:true},artifact=compileNativeLinuxExecutable(program,'json_sum',options);
  assert.deepEqual(verifyNativeLinuxExecutable(program,'json_sum',artifact.image,options),artifact.manifest);
  assert.equal(artifact.manifest.runtime.interpreter,false);assert.equal(artifact.manifest.runtime.dynamicLinker,false);assert.equal(artifact.manifest.runtime.libc,false);
  const dir=mkdtempSync(join(tmpdir(),'gs-json-application-'));
  try{
    const file=join(dir,'sum');writeFileSync(file,artifact.image,{mode:0o700});
    function run(source,capacity=16+10*(Buffer.byteLength(source)+1)){
      const raw=Buffer.from(source),words=packed(raw),input=Buffer.alloc(24+4*words.length);
      [capacity,words.length,raw.length].forEach((n,i)=>input.writeBigInt64LE(BigInt(n),8*i));words.forEach((n,i)=>input.writeInt32LE(n,24+4*i));
      const execution=spawnSync(file,[],{input,env:{PATH:''},timeout:15000,maxBuffer:Math.max(1024*1024,capacity*4+4096)});
      assert.equal(execution.status,0,execution.error?.message??String(execution.signal));assert.equal(execution.stdout.length,capacity*4);
      return Array.from({length:capacity},(_,i)=>execution.stdout.readInt32LE(i*4));
    }
    const expanded=[...pairs];
    for(const bits of [16,32,48,64,80,128,256,1024,4096]){const n=1n<<BigInt(bits);expanded.push([n-1n,1n],[1n,n-1n],[n,-1n],[-1n,n],[-n,1n],[1n,-n],[-n,-1n],[-1n,-n],[n,-n],[n,n],[-n,-n]);}
    let seed=0x7612f0a9;const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
    for(let i=0;i<50;i++){const a=(BigInt(next())<<BigInt(next()%256))+BigInt(next()),b=(BigInt(next())<<BigInt(next()%256))+BigInt(next());expanded.push([next()%3?a:-a,next()%3?b:-b]);}
    for(const [a,b] of expanded){const source=`[${a},${b}]`,result=run(source);assert.equal(result[0],1,source);assert.equal(output(result),(a+b).toString(),source);}
    for(const source of bad){const r=run(source);assert.equal(r[0],2,source);assert.equal(r[2],0);}
    assert.equal(run('[1,2]',45)[0],3);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

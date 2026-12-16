import test from 'node:test';
import assert from 'node:assert/strict';
import {isIP} from 'node:net';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';

const source=['wire','net-address'].map(x=>readFileSync(new URL('../src/stdlib/'+x+'.gs',import.meta.url),'utf8')).join('\n');
const program=compileNative(source);
const regionOptions={kind:'u32',zeroOwned:true,entryDomains:{n:[0,45],operation:[0,2],family:[0,6]},
  outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}};
function packed(input){const b=Buffer.from(input),out=Buffer.alloc(Math.ceil(b.length/4)*4);b.copy(out);return Array.from({length:out.length/4},(_,i)=>out.readUInt32LE(i*4));}
function unpack(words){const b=Buffer.alloc(words.length*4);words.forEach((x,i)=>b.writeUInt32LE(Number(x),4*i));return b;}
function model(input,operation=2,family=0,capacity=48,n=Buffer.byteLength(input)){
  const words=runNativeProgram(program,'net_address',{s:Array(capacity).fill(0xa5a5a5a5n),input:packed(input).map(BigInt),n:BigInt(n),operation:BigInt(operation),family:BigInt(family)});
  const status=Number(words[0]??3n),length=Number(words[2]??0n),all=unpack(words);
  return {status,family:Number(words[3]??0n),output:status===1?all.subarray(128,128+length):Buffer.alloc(0),words,all};
}
function binary6(groups){const b=Buffer.alloc(16);groups.forEach((v,i)=>b.writeUInt16BE(v,2*i));return b;}
const examples=[
  ['0.0.0.0','0.0.0.0'],['255.255.255.255','255.255.255.255'],['192.0.2.1','192.0.2.1'],
  ['::','::'],['::1','::1'],['1::','1::'],['2001:0DB8:0000:0000:0001:0:0:1','2001:db8::1:0:0:1'],
  ['2001:db8:0:0:1:0:0:1','2001:db8::1:0:0:1'],['2001:db8:0:1:1:1:1:1','2001:db8:0:1:1:1:1:1'],
  ['0:0:0:0:0:ffff:c000:0201','::ffff:192.0.2.1'],['::FFFF:192.0.2.1','::ffff:192.0.2.1'],
  ['1:2:3:4:5:6:192.0.2.1','1:2:3:4:5:6:c000:201'],['::192.0.2.1','::c000:201'],
  ['1:2:3:4:5:6:7::','1:2:3:4:5:6:7:0'],['::1:2:3:4:5:6:7','0:1:2:3:4:5:6:7'],
  ['1:2:3:4:5:6:7:8','1:2:3:4:5:6:7:8']
];
test('GS numeric addresses parse and canonicalize IPv4, IPv6 and embedded IPv4',()=>{
  for(const [text,expected] of examples){
    const r=model(text);assert.equal(r.status,1,text);assert.equal(r.family,isIP(text),text);assert.equal(r.output.toString(),expected,text);
    const b=model(text,0);assert.equal(b.status,1,text);assert.equal(b.output.length,isIP(text)===4?4:16);
    assert.equal(model(b.output,1,r.family).output.toString(),expected,text);
    assert.equal(model(expected).output.toString(),expected,'idempotence '+text);
    assert.equal(r.all.subarray(128+r.output.length).every(c=>c===0xa5),true,'owned byte tail '+text);
  }
  assert.deepEqual(model('2001:db8::1',0).output,Buffer.from('20010db8000000000000000000000001','hex'));
  assert.deepEqual(model('::ffff:192.0.2.1',0).output,Buffer.from('00000000000000000000ffffc0000201','hex'));
});
test('GS decimal formatting covers every IPv4 octet without host division',()=>{
  for(let value=0;value<256;value++){
    const bytes=Buffer.from([value,255-value,value,255-value]),text=[...bytes].join('.');
    assert.equal(model(bytes,1,4).output.toString(),text);assert.deepEqual(model(text,0).output,bytes);
  }
});
test('GS IPv6 compression uses the first longest run and never a single zero',()=>{
  for(let mask=0;mask<256;mask++){
    const groups=Array.from({length:8},(_,i)=>(mask>>i)&1?0:0x100+i),b=binary6(groups);
    const expanded=groups.map(x=>x.toString(16).padStart(4,'0')).join(':');
    const expected=new URL('http://['+expanded+']/').hostname.slice(1,-1);
    const r=model(b,1,6);assert.equal(r.status,1);assert.equal(r.output.toString(),expected,'mask '+mask);
    assert.deepEqual(model(expanded,0).output,b);assert.deepEqual(model(r.output,0).output,b);
  }
});
const invalid=['','1','127.1','1.2.3','1.2.3.4.5','1..2.3','1.2.3.','01.2.3.4','1.2.3.04','256.1.1.1','-1.2.3.4','+1.2.3.4','1.2.3.4 ',' 1.2.3.4','0x7f.0.0.1','1.2.3.4\0',':',':1','1:',':::','1:::2','1::2::3','1:2:3:4:5:6:7','1:2:3:4:5:6:7:8:9','1:2:3:4:5:6:7:8::','::1:2:3:4:5:6:7:8','12345::','gggg::','[::1]','::1/128','::1%eth0','::ffff:192.00.2.1','::ffff:192.0.2','1:2:3:4:5:6:7:192.0.2.1','::ffff:192.0.2.256','::ffff:.1.2.3','::ffff:1.2.3.4:1'];
test('GS address rejection and deterministic malformed-input comparison',()=>{
  for(const text of invalid){const r=model(text);assert.equal(r.status,2,text);assert.equal(r.words[2],0n,text);}
  let state=0x47534e54;const next=()=>state=(Math.imul(state,1664525)+1013904223)>>>0;
  const alphabet='0123456789abcdefABCDEF:.xyz +-';
  for(let k=0;k<300;k++){
    const text=Array.from({length:next()%45+1},()=>alphabet[next()%alphabet.length]).join('');
    assert.equal(model(text).status===1,isIP(text)!==0,text);
  }
});
test('GS address geometry and capacity failures never publish partial output',()=>{
  for(const n of [-1,100])assert.equal(model('::1',2,0,48,n).status,4);
  for(const capacity of [0,1,2,31])assert.equal(model('::1',2,0,capacity).words.length,capacity);
  for(const text of ['1.2.3.4','2001:db8::1234']){const r=model(text,2,0,33);assert.equal(r.status,3);assert.equal(r.words[2],0n);}
  for(const [b,f] of [[Buffer.alloc(4),6],[Buffer.alloc(16),4],[Buffer.alloc(16),5]])assert.equal(model(b,1,f).status,4);
  assert.equal(model('::1',3).status,4);
});
function frame(input,operation=2,family=0,capacity=48){
  input=Buffer.from(input);const words=packed(input),b=Buffer.alloc(40+words.length*4);
  [capacity,words.length,input.length,operation,family].forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));words.forEach((v,i)=>b.writeUInt32LE(v,40+4*i));return b;
}
test('GS addresses execute as one checked freestanding ELF with no Node runtime',{skip:process.platform!=='linux'||process.arch!=='x64'},()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-net-address-'));
  try{
    const a=compileNativeLinuxExecutable(program,'net_address',{regionOptions,isolate:true});
    assert.deepEqual(verifyNativeLinuxExecutable(program,'net_address',a.image,{regionOptions,isolate:true}),a.manifest);
    for(const key of ['interpreter','dynamicLinker','libc'])assert.equal(a.manifest.runtime[key],false);
    const file=join(dir,'net-address');writeFileSync(file,a.image,{mode:0o700});
    const run=input=>spawnSync(file,[],{input,env:{PATH:''},timeout:10000,maxBuffer:1024*1024});
    let observations=0;
    for(const [text,expected] of examples){
      let r=run(frame(text));assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.toString(),expected);observations++;
      const binary=model(text,0).output;r=run(frame(text,0));assert.equal(r.status,0);assert.deepEqual(r.stdout,binary);observations++;
      r=run(frame(binary,1,isIP(text)));assert.equal(r.status,0);assert.equal(r.stdout.toString(),expected);observations++;
    }
    for(let value=0;value<256;value++){const b=Buffer.from([value,255-value,value,255-value]),r=run(frame(b,1,4));assert.equal(r.status,0);assert.equal(r.stdout.toString(),[...b].join('.'));observations++;}
    for(const text of invalid){const r=run(frame(text));assert.equal(r.status,3,text);assert.equal(r.stdout.length,0,text);observations++;}
    for(const b of [Buffer.alloc(0),frame('::1').subarray(0,-1)]){const r=run(b);assert.equal(r.status,2);assert.equal(r.stdout.length,0);}
    const corrupt=Buffer.from(a.image);corrupt[corrupt.length-1]^=1;assert.throws(()=>verifyNativeLinuxExecutable(program,'net_address',corrupt,{regionOptions,isolate:true}));
    console.log('native address observations',observations,'ELF bytes',a.image.length);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('GS address public contract preserves caller-owned region extent',async()=>{
  const verifier=await createNativeVerifier({solver:'native'});
  try{const proof=await verifier.checkProgram(program);assert.equal(proof.functions.find(x=>x.name==='net_address').status,'proven');}
  finally{await verifier.close();}
});

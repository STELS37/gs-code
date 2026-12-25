import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {readRegisteredNativeSource} from '../src/selfhost/modules.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
const program=compileNative(readRegisteredNativeSource(fileURLToPath(new URL('../src/selfhost/json-integer.gs',import.meta.url))));
const linux=process.platform==='linux'&&process.arch==='x64';
function packed(raw){const b=Buffer.alloc(Math.ceil(raw.length/4)*4);raw.copy(b);return Array.from({length:b.length/4},(_,i)=>b.readInt32LE(i*4));}
function limbs(value){const result=[value<0n?1:0];let magnitude=value<0n?-value:value;while(magnitude){result.push(Number(magnitude&65535n));magnitude>>=16n;}return result;}
function model(name,input,capacity,scalars,fill=0){return runNativeProgram(program,name,{s:Array(capacity).fill(BigInt(fill)),input,...scalars}).map(Number);}
function decode(source,capacity=7+source.length,options={}){const raw=Buffer.from(source);return model('json_integer_decode',packed(raw),capacity,{n:raw.length,start:0,end:raw.length,...options});}
function encode(input,{a=0,n=input.length-a-1,capacity=8+6*n}={}){return model('json_integer_encode',input,capacity,{a,n});}
const payload=result=>Buffer.from(result.slice(result[1],result[1]+result[2])).toString('ascii');
const samples=['0','-0','1','-1','9','10','-10','65535','65536','65537','4294967295','4294967296','9007199254740993','-9223372036854775808','9223372036854775807','18446744073709551617'];
test('GS JSON integer codec uses the existing normalized sign/u16-limb ABI without narrowing',()=>{
  for(const source of samples){
    const expected=limbs(BigInt(source)),d=decode(source,6+expected.length);assert.equal(d[0],1);assert.equal(d[1],6);assert.equal(d[2],expected.length-1);assert.deepEqual(d.slice(6),expected);
    assert.equal(Number(runNativeProgram(program,'bi_sign',{s:d,a:6,n:d[2]})),BigInt(source)<0n?-1:BigInt(source)>0n?1:0);
    const e=encode(d,{a:6,n:d[2]});assert.equal(e[0],1);assert.equal(payload(e),BigInt(source).toString());
    const wrapped='prefix:'+source+':suffix',raw=Buffer.from(wrapped),at=7;
    const w=model('json_integer_decode',packed(raw),6+expected.length,{n:raw.length,start:at,end:at+source.length},12345);assert.deepEqual(w.slice(6),expected);
  }
  for(const input of [[0],[1],[0,0,0],[1,0,0],[1,1,0,0]]){const e=encode(input);assert.equal(e[0],1);assert.equal(payload(e),input[1]===1?'-1':'0');}
});
test('GS integer conversion rejects noninteger spellings, malformed extents and invalid limb slots',()=>{
  for(const source of ['', '-', '+1','01','-01','--1',' 1','1 ','1.0','1e3','1E-3','NaN','null','"1"','١','1\0']){const d=decode(source);assert.equal(d[0],2,source);assert.equal(d[2],0);}
  for(const options of [{start:-1},{end:4},{start:2,end:1},{n:-1},{n:9}]){const d=decode('123',10,options);assert.equal(d[0],2);assert.equal(d[2],0);}
  for(const input of [[],[2],[0,-1],[0,65536],[1,123,0,-1]]){const e=encode(input,{n:Math.max(0,input.length-1),capacity:40});assert.equal(e[0],2,JSON.stringify(input));assert.equal(e[2],0);}
  for(const options of [{a:-1},{a:2,n:0},{n:-1},{n:2}]){const e=encode([0,1],{capacity:20,...options});assert.equal(e[0],2);assert.equal(e[2],0);}
});
test('GS integer codec checks exact destination capacity and exposes no truncated number',()=>{
  for(const source of samples){const expected=limbs(BigInt(source));const d=decode(source,5+expected.length);assert.equal(d[0],3,source);assert.equal(d[2],0);
    const count=expected.length-1,size=BigInt(source).toString().length,exact=6+count+size;
    const e=encode(expected,{capacity:exact});assert.equal(e[0],1);assert.equal(e[2],size);
    const short=encode(expected,{capacity:exact-1});assert.equal(short[0],3);assert.equal(short[2],0);
  }
});
test('GS integer public arena contracts are established by the native verifier',async()=>{
  const verifier=await createNativeVerifier({solver:'native'});
  try{const proof=await verifier.checkProgram(program);for(const name of ['json_integer_decode','json_integer_encode']){const result=proof.functions.find(f=>f.name===name);assert.equal(result.status,'proven',name);assert.equal(result.callSafety,'proven',name);}}finally{await verifier.close();}
});
function frame(capacity,input,scalars){const header=[capacity,input.length,...scalars],b=Buffer.alloc(8*header.length+4*input.length);header.forEach((v,i)=>b.writeBigInt64LE(BigInt(v),8*i));input.forEach((v,i)=>b.writeInt32LE(v,8*header.length+4*i));return b;}
test('standalone GS integer ELFs agree with independent BigInt across random widths and 4096-bit boundaries',{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-json-integer-')),options={regionOptions:{kind:'s32',zeroOwned:true},isolate:true},files={};
  try{
    for(const name of ['json_integer_decode','json_integer_encode']){const artifact=compileNativeLinuxExecutable(program,name,options);assert.deepEqual(verifyNativeLinuxExecutable(program,name,artifact.image,options),artifact.manifest);const file=join(dir,name);writeFileSync(file,artifact.image,{mode:0o700});files[name]=file;}
    function run(name,capacity,input,scalars){const r=spawnSync(files[name],[],{input:frame(capacity,input,scalars),env:{PATH:''},timeout:15000,maxBuffer:Math.max(1024*1024,capacity*4+4096)});assert.equal(r.status,0,r.error?.message??String(r.signal));assert.equal(r.stdout.length,capacity*4);return Array.from({length:capacity},(_,i)=>r.stdout.readInt32LE(i*4));}
    let state=0x16f0a49b;const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state>>>0;};
    const values=[...samples.map(BigInt),0n,1n<<4096n,(1n<<4096n)-1n,-(1n<<4096n),-(1n<<4096n)+1n];
    for(let i=0;i<120;i++){let value=0n;const words=next()%17;for(let j=0;j<words;j++)value=(value<<32n)+BigInt(next());values.push(next()%2?-value:value);}
    for(const value of values){const source=value.toString(),raw=Buffer.from(source),expected=limbs(value),capacity=6+expected.length;
      const d=run('json_integer_decode',capacity,packed(raw),[raw.length,0,raw.length]);assert.equal(d[0],1,source);assert.deepEqual(d.slice(6),expected,source);assert.equal(d[2],expected.length-1);
      const e=run('json_integer_encode',6+d[2]+source.length,d,[6,d[2]]);assert.equal(e[0],1,source);assert.equal(payload(e),source);
    }
    for(const source of ['01','-','1e3','1.0']){const raw=Buffer.from(source),d=run('json_integer_decode',32,packed(raw),[raw.length,0,raw.length]);assert.equal(d[0],2);assert.equal(d[2],0);}
    assert.equal(run('json_integer_decode',7,packed(Buffer.from('1')),[1,0,1])[0],3);
    assert.equal(run('json_integer_encode',7,[0,1],[0,1])[0],3);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

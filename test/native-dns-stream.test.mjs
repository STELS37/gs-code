import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
const source=['wire','dns'].map(x=>readFileSync(new URL('../src/stdlib/'+x+'.gs',import.meta.url),'utf8')).join('\n'),program=compileNative(source);
const message=Buffer.from('123481800001000100000000076578616d706c6503636f6d0000010001c00c000100010000012c0004c0000201','hex');
function framed(bytes){const b=Buffer.alloc(bytes.length+2);b.writeUInt16BE(bytes.length);bytes.copy(b,2);return b;}
const input=framed(message);
function packed(bytes){const b=Buffer.alloc(Math.ceil(bytes.length/4)*4);bytes.copy(b);return Array.from({length:b.length/4},(_,i)=>BigInt(b.readUInt32LE(i*4)));}
function unpack(words){const b=Buffer.alloc(words.length*4);words.forEach((v,i)=>b.writeUInt32LE(Number(v),i*4));return b;}
const init=(capacity=80)=>runNativeProgram(program,'dns_tcp_init',{s:Array(capacity).fill(0xa5a5a5a5n)});
const feed=(s,bytes,n=bytes.length)=>runNativeProgram(program,'dns_tcp_feed',{s,input:packed(bytes),n:BigInt(n)});
const body=s=>unpack(s).subarray(192,192+Number(s[2]));
test('GS DNS TCP stream survives every segmentation boundary and empty reads',()=>{
  for(let split=0;split<=input.length;split++){
    let state=feed(init(),input.subarray(0,split));
    assert.equal(state[8],BigInt(split));assert.equal(state[9],BigInt(split));
    if(split<input.length){assert.equal(state[0],0n);assert.equal(state[2],0n);}
    state=feed(state,Buffer.alloc(0));assert.equal(state[8],0n);
    state=feed(state,input.subarray(split));assert.equal(state[0],1n);assert.equal(state[8],BigInt(input.length-split));
    assert.equal(state[9],BigInt(input.length));assert.deepEqual(body(state),message);
    assert.equal(unpack(state).subarray(192+message.length).every(x=>x===0xa5),true);
  }
  let state=init();for(const value of input)state=feed(state,Buffer.from([value]));
  assert.equal(state[0],1n);assert.deepEqual(body(state),message);
});
test('GS DNS TCP coalesced frames expose exact consumption without swallowing the next message',()=>{
  const two=Buffer.concat([input,input]);let state=feed(init(),two);
  assert.equal(state[0],1n);assert.equal(state[8],BigInt(input.length));assert.deepEqual(body(state),message);
  state=feed(state,two);assert.equal(state[8],0n);assert.deepEqual(body(state),message);
  const next=feed(init(),two.subarray(input.length));assert.deepEqual(body(next),message);
});
test('GS DNS TCP validates lengths, geometry, state identity and output capacity',()=>{
  for(let length=0;length<12;length++){
    const b=Buffer.alloc(2);b.writeUInt16BE(length);const s=feed(init(),b);
    assert.equal(s[0],2n);assert.equal(s[2],0n);assert.equal(s[8],2n);
    assert.equal(feed(s,input)[0],2n);
  }
  const tooSmall=feed(init(49),input);assert.equal(tooSmall[0],3n);assert.equal(tooSmall[2],0n);assert.equal(tooSmall[8],2n);
  assert.equal(feed(Array(80).fill(0n),input)[0],4n);
  for(const n of [-1,input.length+10])assert.equal(feed(init(),input,n)[0],4n);
  for(const capacity of [0,1,2,47])assert.equal(init(capacity).length,capacity);
});
function nativeFrame(state,bytes,{zero=false}={}){
  const p=packed(bytes),b=Buffer.alloc(24+(zero?0:state.length*4)+p.length*4);
  [state.length,p.length,bytes.length].forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));
  if(!zero)unpack(state).copy(b,24);unpack(p).copy(b,24+(zero?0:state.length*4));return b;
}
test('GS TCP incremental state and full 65535-byte payloads execute natively',{skip:process.platform!=='linux'||process.arch!=='x64'},()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-dns-stream-'));let observations=0;
  try{
    const build=(name,zeroOwned,output)=>{
      const regionOptions={kind:'u32',zeroOwned,entryDomains:{n:[0,4294967295]},...(output?{outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}:{})};
      const a=compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true});assert.deepEqual(verifyNativeLinuxExecutable(program,name,a.image,{regionOptions,isolate:true}),a.manifest);
      const file=join(dir,name);writeFileSync(file,a.image,{mode:0o700});console.log(name,'ELF bytes',a.image.length);return file;
    };
    const incremental=build('dns_tcp_feed',false,false),encoder=build('dns_tcp_encode',true,true),decoder=build('dns_tcp_decode',true,true);
    function launch(file,bytes){const r=spawnSync(file,[],{input:bytes,env:{PATH:''},timeout:10000,maxBuffer:1024*1024});observations++;return r;}
    let state=init();
    for(const c of input){const r=launch(incremental,nativeFrame(state,Buffer.from([c])));assert.equal(r.status,0);state=packed(r.stdout);}
    assert.equal(state[0],1n);assert.deepEqual(body(state),message);
    for(let split=0;split<=input.length;split++){
      let state=init();for(const bytes of [input.subarray(0,split),input.subarray(split)]){const r=launch(incremental,nativeFrame(state,bytes));assert.equal(r.status,0);state=packed(r.stdout);}
      assert.equal(state[0],1n);assert.deepEqual(body(state),message);
    }
    for(const length of [12,13,255,256,4096,65535]){
      const bytes=Buffer.from(Array.from({length},(_,i)=>(i*79+length)%256)),s=Array(48+Math.ceil((length+2)/4)).fill(0n);
      const encoded=launch(encoder,nativeFrame(s,bytes,{zero:true}));assert.equal(encoded.status,0);assert.deepEqual(encoded.stdout,framed(bytes));
      const decoded=launch(decoder,nativeFrame(s,encoded.stdout,{zero:true}));assert.equal(decoded.status,0);assert.deepEqual(decoded.stdout,bytes);
    }
    const coalesced=launch(decoder,nativeFrame(Array(80).fill(0n),Buffer.concat([input,input]),{zero:true}));assert.equal(coalesced.status,0);assert.deepEqual(coalesced.stdout,message);
    for(const bytes of [Buffer.alloc(0),input.subarray(0,1),input.subarray(0,-1),Buffer.from([0,1,0])]){
      const r=launch(decoder,nativeFrame(Array(80).fill(0n),bytes,{zero:true}));assert.equal(r.status,3);assert.equal(r.stdout.length,0);
    }
    console.log('native DNS TCP observations',observations);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('GS DNS TCP entry contracts retain state region geometry',async()=>{
  const verifier=await createNativeVerifier({solver:'native'});
  try{const proof=await verifier.checkProgram(program);for(const name of ['dns_tcp_init','dns_tcp_feed','dns_tcp_encode','dns_tcp_decode'])assert.equal(proof.functions.find(f=>f.name===name)?.status,'proven',name);}
  finally{await verifier.close();}
});

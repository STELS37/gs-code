import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,openSync,closeSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
import {compileNativeLinuxStream,verifyNativeLinuxStream} from '../src/native-machine-linux-stream.mjs';
import {jsonProgram,packedBytes} from '../integration/native-json/runtime.mjs';
import {buildJsonStream} from '../integration/native-json/build-stream.mjs';

const native=process.platform==='linux'&&process.arch==='x64';
const identity='fn begin(s:ints)->ints=s; fn feed(s:ints,input:ints,n:int,complete:bool)->ints=s;';
const counter=`
fn begin(s:ints)->ints=ints_set(s,0,ints_get(s,0,0)+1);
fn byte(input:ints,i:int)->int=u32_and(u32_shr(ints_get(input,u32_shr(i,2),0),u32_and(i,3)*8),255);
fn sum(s:ints,i:int,input:ints)->ints=ints_set(s,2,ints_get(s,2,0)+byte(input,i));
fn padding(s:ints,input:ints,n:int)->ints=
  u32_and(n,3)==0 || u32_shr(ints_get(input,ints_len(input)-1,0),u32_and(n,3)*8)==0 ? s : ints_set(s,5,1);
fn feed(s:ints,input:ints,n:int,complete:bool)->ints=
  complete ? ints_set(s,3,ints_get(s,3,0)+1) :
  padding(ints_set(ints_set(iterate(sum,n,s,input),1,ints_get(s,1,0)+n),4,
    ints_get(s,4,0)+(ints_len(input)==u32_shr(n+3,2) ? 0 : 1)),input,n);
`;
const counters=compileNative(counter),json=jsonProgram();
function decode(raw){assert.equal(raw.length%4,0);return Array.from({length:raw.length/4},(_,i)=>raw.readInt32LE(4*i));}
function fixture(t,artifact){
  const directory=mkdtempSync(join(tmpdir(),'gs-raw-stream-')),file=join(directory,'stream');
  writeFileSync(file,artifact.image,{mode:0o700});t.after(()=>rmSync(directory,{recursive:true,force:true}));
  return {file,directory};
}
function run(file,input,options={}){
  return spawnSync(file,[],{input,env:{PATH:''},timeout:15000,maxBuffer:8*1024*1024,...options});
}
function success(file,input,options){const r=run(file,input,options);assert.equal(r.status,0,r.error?.message??String(r.signal));return decode(r.stdout);}
async function fragments(file,parts){
  const child=spawn(file,[],{env:{PATH:''},stdio:['pipe','pipe','pipe']}),output=[],errors=[];
  const timeout=setTimeout(()=>child.kill('SIGKILL'),15000),closed=once(child,'close');
  child.stdout.on('data',b=>output.push(b));child.stderr.on('data',b=>errors.push(b));
  try{
    for(const part of parts){
      if(!child.stdin.write(part))await once(child.stdin,'drain');
      await new Promise(resolve=>setImmediate(resolve));
    }
    child.stdin.end();const [status,signal]=await closed;
    assert.equal(status,0,String(signal)+' '+Buffer.concat(errors));return decode(Buffer.concat(output));
  }finally{clearTimeout(timeout);if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');}
}

test('stream template literal contracts are checked without an external solver',async()=>{
  const program=compileNative(readFileSync(new URL('../src/selfhost/elf-stream.gs',import.meta.url),'utf8'));
  const verifier=await createNativeVerifier({solver:'native'});
  try{const result=await verifier.checkProgram(program);assert.equal(result.status,'proven');assert.equal(result.functions.length,2);}
  finally{await verifier.close();}
});
test('native raw-stream configuration rejects ambiguous and overflowing layouts',()=>{
  for(const options of [null,[],{unknown:true},{stateWords:-1},{stateWords:0.5},{inputBytes:0},{inputBytes:Infinity},
    {outputWords:257},{maximumBytes:-1},{maximumBytes:2147483648},{isolate:1},{stateWords:536870912},
    {stateWords:536870900,inputBytes:4096}])
    assert.throws(()=>compileNativeLinuxStream(identity,'begin','feed',options),/GS Linux stream/);
  for(const [source,begin,feed] of [[identity,'missing','feed'],[identity,'begin','missing'],
    ['fn begin(s:ints,n:int)->ints=s; fn feed(s:ints,input:ints,n:int,complete:bool)->ints=s;','begin','feed'],
    ['fn begin(s:ints)->ints=s; fn feed(s:ints,input:ints,n:int,complete:int)->ints=s;','begin','feed']])
    assert.throws(()=>compileNativeLinuxStream(source,begin,feed),/must have/);
  assert.throws(()=>compileNativeLinuxStream('fn begin(s:ints)->ints requires ints_len(s)>0 = s; fn feed(s:ints,input:ints,n:int,complete:bool)->ints=s;','begin','feed'),/preconditions/);
});
test('canonical kernel input is unchanged and the deterministic image has one shared closure',()=>{
  const before=JSON.stringify(counters),options={stateWords:6,inputBytes:7,outputWords:6};
  const a=compileNativeLinuxStream(counters,'begin','feed',options),b=compileNativeLinuxStream(counters,'begin','feed',options);
  assert.equal(JSON.stringify(counters),before);assert.deepEqual(a.image,b.image);
  assert.deepEqual(verifyNativeLinuxStream(counters,'begin','feed',a.image,options),a.manifest);
  assert.equal(a.manifest.kernel.closures,1);assert.equal(a.manifest.settings.layout.totalBytes,76);
  for(const key of ['interpreter','dynamicLinker','libc','node','hostCallbacks'])assert.equal(a.manifest.runtime[key],false);
  assert.deepEqual(a.manifest.runtime.systemCalls,['read','mmap','write','exit']);
  assert.equal(a.manifest.verification.semanticMachineEquivalence,false);
  for(const at of [0,40,176,a.image.length-1]){const changed=Buffer.from(a.image);changed[at]^=1;
    assert.throws(()=>verifyNativeLinuxStream(counters,'begin','feed',changed,options));}
  assert.throws(()=>verifyNativeLinuxStream(counters,'begin','feed',a.image.subarray(0,-1),options));
  assert.throws(()=>verifyNativeLinuxStream(counters,'begin','feed',a.image,{...options,inputBytes:8}));
  assert.throws(()=>verifyNativeLinuxStream(counters,'begin','feed',[],options),/expected executable/);
});
test('initialization and EOF occur once, exact byte counts and zero padding survive reused partial words',{skip:!native},t=>{
  const input=Buffer.from(Array.from({length:8197},(_,i)=>(i*71+33)&255));
  const expectedSum=input.reduce((a,b)=>a+b,0);
  for(const inputBytes of [1,2,3,4,7,64,4096])for(const isolate of [false,true]){
    const a=compileNativeLinuxStream(counters,'begin','feed',{stateWords:6,inputBytes,isolate});
    const {file}=fixture(t,a),actual=success(file,input);
    assert.deepEqual(actual,[1,input.length,expectedSum,1,0,0]);
    assert.deepEqual(success(file,Buffer.alloc(0)),[1,0,0,1,0,0]);
  }
});
test('short independent pipe writes do not reset state or require a host framing protocol',{skip:!native},async t=>{
  const a=compileNativeLinuxStream(counters,'begin','feed',{stateWords:6,inputBytes:37});
  const {file}=fixture(t,a),parts=Array.from({length:250},(_,i)=>Buffer.alloc((i%17)+1,i&255)),raw=Buffer.concat(parts);
  assert.deepEqual(await fragments(file,parts),[1,raw.length,raw.reduce((a,b)=>a+b,0),1,0,0]);
});
test('empty ownership and empty output remain valid physical configurations',{skip:!native},t=>{
  for(const options of [{stateWords:0,outputWords:0,inputBytes:1},{stateWords:7,outputWords:0,inputBytes:3}]){
    const {file}=fixture(t,compileNativeLinuxStream(identity,'begin','feed',options));
    assert.deepEqual(success(file,'arbitrary bytes'),[]);assert.deepEqual(success(file,''),[]);
  }
});
test('input limit is exact and over-limit streams publish no partial state',{skip:!native},t=>{
  for(const inputBytes of [1,7,4096])for(const maximumBytes of [0,1,7,67]){
    const {file}=fixture(t,compileNativeLinuxStream(counters,'begin','feed',{stateWords:6,inputBytes,maximumBytes}));
    assert.equal(success(file,Buffer.alloc(maximumBytes,97))[1],maximumBytes);
    const r=run(file,Buffer.alloc(maximumBytes+1,97));assert.equal(r.status,6);assert.equal(r.stdout.length,0);
  }
});
test('kernel range and read/write failures cannot be reported as transport success',{skip:!native},t=>{
  const overflow='fn begin(s:ints)->ints=ints_set(s,0,2147483647); fn feed(s:ints,input:ints,n:int,complete:bool)->ints=ints_set(s,0,ints_get(s,0,0)+1);';
  const {file}=fixture(t,compileNativeLinuxStream(overflow,'begin','feed',{stateWords:1}));
  const failure=run(file,'x');assert.equal(failure.status,3);assert.equal(failure.stdout.length,0);
  const identityFile=fixture(t,compileNativeLinuxStream(identity,'begin','feed',{stateWords:1}));
  const writeOnly=openSync(join(identityFile.directory,'write-only-input'),'w');
  try{const r=run(identityFile.file,undefined,{stdio:[writeOnly,'pipe','pipe']});assert.equal(r.status,2);assert.equal(r.stdout.length,0);}
  finally{closeSync(writeOnly);}
  const full=openSync('/dev/full','w');
  try{const r=run(identityFile.file,'',{stdio:['pipe',full,'pipe']});assert.equal(r.status,2);}
  finally{closeSync(full);}
});
test('large fixed-prefix output is fully written across pipe backpressure',{skip:!native},t=>{
  const source='fn cell(s:ints,i:int)->ints=ints_set(s,i,i); fn begin(s:ints)->ints=iterate(cell,ints_len(s),s); fn feed(s:ints,input:ints,n:int,complete:bool)->ints=s;';
  const {file}=fixture(t,compileNativeLinuxStream(source,'begin','feed',{stateWords:20000,inputBytes:3}));
  assert.deepEqual(success(file,''),Array.from({length:20000},(_,i)=>i));
});
test('a declared dispatcher name collision is resolved without replacing any user function',{skip:!native},t=>{
  const source=identity+' fn gs_stream_dispatch(s:ints)->ints=ints_set(s,0,99);';
  const {file}=fixture(t,compileNativeLinuxStream(source,'begin','feed',{stateWords:1}));
  assert.deepEqual(success(file,'anything'),[0]);
});
test('raw native JSON agrees with the canonical parser across source, Unicode, finalization and depth errors',{skip:!native},t=>{
  const fixtures=['null','true','false','0','-1e+10000','""','"é🌍"','"\\uD800"','[]','{}',
    '{"a":[1,2,true],"a":null}','','[','[1,]','{"a":}','[1 2]','01','1e+','"\\q"','null x','\uFEFF{}'];
  const raw=fixtures.map(x=>Buffer.from(x)).concat([Buffer.from([34,0xed,0xa0,0x80,34]),Buffer.from([34,0xf0,0x9f,34])]);
  for(const inputBytes of [1,3,7,4096]){
    const a=compileNativeLinuxStream(json,'json_validate_begin','json_validate_feed',{stateWords:126,outputWords:16,inputBytes}),{file}=fixture(t,a);
    for(const input of raw){const expected=runNativeProgram(json,'json_parse',{s:Array(512).fill(0),input:packedBytes(input),n:input.length}).map(Number);
      const result=success(file,input);assert.deepEqual(result.slice(0,2),expected.slice(0,2),input.toString('hex'));assert.equal(result[2],0);assert.equal(result[4],-1);assert.equal(result[13],16);}
  }
  const {file}=fixture(t,compileNativeLinuxStream(json,'json_validate_begin','json_validate_feed',{stateWords:36,outputWords:16,inputBytes:97}));
  const wide=Buffer.from('['+Array(100000).fill('12345').join(',')+']');
  assert.equal(success(file,wide)[0],1);assert.equal(success(file,'[[0]]')[0],3);
});
test('JSON stream build publication is create-only and validates staged bytes before linking',{skip:!native},t=>{
  const directory=mkdtempSync(join(tmpdir(),'gs-json-publish-')),file=join(directory,'validate');
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const manifest=buildJsonStream(file,{depth:1,inputBytes:7});
  assert.equal(manifest.settings.stateWords,36);assert.equal(success(file,'[1,2,3]')[0],1);
  const before=readFileSync(file);
  assert.throws(()=>buildJsonStream(file,{depth:2,inputBytes:8}),e=>e.code==='EEXIST');
  assert.deepEqual(readFileSync(file),before);
  assert.throws(()=>buildJsonStream(join(directory,'bad'),{depth:-1}),/depth/);
});

test('all two-fragment raw writes preserve split UTF-8 and escape acceptance',{skip:!native},async t=>{
  const {file}=fixture(t,compileNativeLinuxStream(json,'json_validate_begin','json_validate_feed',{stateWords:86,outputWords:16,inputBytes:5}));
  const input=Buffer.from('["é🌍","\\uD800",1e+10]');
  for(let cut=0;cut<=input.length;cut++){
    const result=await fragments(file,[input.subarray(0,cut),input.subarray(cut)]);assert.equal(result[0],1);assert.equal(result[1],input.length);
  }
});

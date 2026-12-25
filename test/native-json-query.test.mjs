import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {readRegisteredNativeSource} from '../src/selfhost/modules.mjs';
import {fileURLToPath} from 'node:url';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
const program=compileNative(readRegisteredNativeSource(fileURLToPath(new URL('../src/selfhost/json-query.gs',import.meta.url))));
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function packed(raw){const b=Buffer.alloc(Math.ceil(raw.length/4)*4);raw.copy(b);return Array.from({length:b.length/4},(_,i)=>b.readInt32LE(i*4));}
function document(source){const raw=Buffer.from(source),input=packed(raw),n=raw.length;const tape=runNativeProgram(program,'json_parse',{s:Array(16+10*(n+1)).fill(0n),input,n}).map(Number);assert.equal(tape[0],1);return {raw,input,n,tape};}
function query(doc,key,{capacity=10+doc.n,node=0,lastWins=true,n=doc.n,tape=doc.tape}={}){
  return runNativeProgram(program,'json_object_find',{s:Array(capacity).fill(0n),input:doc.input,tape,n,node,key:units(key),lastWins}).map(Number);
}
function value(doc,result){const node=result[3];return node<0?undefined:JSON.parse(doc.raw.subarray(doc.tape[16+10*node+1],doc.tape[16+10*node+2]));}
const cases=[
  ['{"x":1,"y":2,"\\u0078":3}','x',1,3,2],
  ['{"x":1,"y":2}','y',2,2,1],
  ['{"x":1,"y":2}','missing',undefined,undefined,0],
  ['{"":0,"nested":{"":1}}','',0,0,1],
  ['{"\\u0000":1,"\\uD800":2,"\\uDfff":3,"🌍":4,"\\ud83c\\udf0d":5}','\0',1,1,1],
  ['{"\\u0000":1,"\\uD800":2,"\\uDfff":3,"🌍":4,"\\ud83c\\udf0d":5}','\ud800',2,2,1],
  ['{"\\u0000":1,"\\uD800":2,"\\uDfff":3,"🌍":4,"\\ud83c\\udf0d":5}','🌍',4,5,2],
  ['{"a\\/b":true,"a/b":false}','a/b',true,false,2],
  ['{"é":1,"é":2,"文":3,"العربية":4}','é',1,1,1],
  ['{"é":1,"é":2,"文":3,"العربية":4}','العربية',4,4,1],
  ['{"__proto__":1,"constructor":2,"toString":3}','__proto__',1,1,1],
  ['{}','',undefined,undefined,0]
];
test('GS object lookup decodes semantic key names and reports explicit duplicate selection',()=>{
  for(const [source,key,first,last,matches] of cases){const doc=document(source);for(const lastWins of [false,true]){const result=query(doc,key,{lastWins});assert.equal(result[0],1);assert.equal(result[4],matches);assert.deepEqual(value(doc,result),lastWins?last:first);assert.equal(result[5]<0,matches===0);}}
  const doc=document('{"a":{"x":7},"x":9}'),nested=query(doc,'a')[3];assert.equal(value(doc,query(doc,'x',{node:nested})),7);
  for(let i=0;i<128;i++){
    const name=String.fromCharCode(i),source='{'+JSON.stringify(name)+':1,"\\u'+i.toString(16).padStart(4,'0')+'":2}',doc=document(source);
    const result=query(doc,name);assert.equal(result[0],1);assert.equal(result[4],2);assert.equal(value(doc,result),2);
  }
});
test('GS query failure clears matches and distinguishes absent members from insufficient key workspace',()=>{
  const doc=document('{"x":1,"longer":2}');
  const short=query(doc,'x',{capacity:11});assert.equal(short[0],3);assert.deepEqual(short.slice(3,6),[-1,0,-1]);
  const exact=query(doc,'longer',{capacity:16});assert.equal(exact[0],1);assert.equal(value(doc,exact),2);
  for(const n of [-1,doc.n-1,4*doc.input.length+1]){const result=query(doc,'x',{n});assert.equal(result[0],2);assert.deepEqual(result.slice(3,6),[-1,0,-1]);}
  for(const node of [-1,1,doc.tape[2]]){const result=query(doc,'x',{node});assert.equal(result[0],2);}
  const pending=[...doc.tape];pending[0]=4;assert.equal(query(doc,'x',{tape:pending})[0],2);
  for(let capacity=0;capacity<10;capacity++){const result=query(doc,'x',{capacity});assert.equal(result.length,capacity);if(capacity)assert.equal(result[0],3);}
  assert.equal(query(document('[]'),'x')[0],2);
});
test('GS JSON public owned-arena length contracts are independently established',async()=>{
  const verifier=await createNativeVerifier({solver:'native'});
  try{
    const proof=await verifier.checkProgram(program);
    for(const name of ['json_parse','json_string_decode','json_string_encode','json_stream_begin','json_feed','json_object_find']){
      const result=proof.functions.find(f=>f.name===name);assert.equal(result.status,'proven',name);assert.equal(result.callSafety,'proven',name);
    }
  }finally{await verifier.close();}
});
test('standalone GS object lookup executes with four independent regions and no host JSON runtime',{skip:process.platform!=='linux'||process.arch!=='x64'},()=>{
  const options={regionOptions:{kind:'s32',zeroOwned:true},isolate:true},artifact=compileNativeLinuxExecutable(program,'json_object_find',options);
  assert.deepEqual(verifyNativeLinuxExecutable(program,'json_object_find',artifact.image,options),artifact.manifest);
  const dir=mkdtempSync(join(tmpdir(),'gs-json-query-'));
  try{
    const file=join(dir,'query');writeFileSync(file,artifact.image,{mode:0o700});
    for(const [source,key] of cases){
      const doc=document(source),keyUnits=units(key),capacity=10+doc.n;
      for(const lastWins of [false,true]){
        const header=[capacity,doc.tape.length,doc.input.length,keyUnits.length,doc.n,0,lastWins?1:0],words=[...doc.tape,...doc.input,...keyUnits];
        const data=Buffer.alloc(8*header.length+4*words.length);header.forEach((v,i)=>data.writeBigInt64LE(BigInt(v),8*i));words.forEach((v,i)=>data.writeInt32LE(v,8*header.length+4*i));
        const run=spawnSync(file,[],{input:data,env:{PATH:''},timeout:10000,maxBuffer:1024*1024});assert.equal(run.status,0,run.error?.message??String(run.signal));
        assert.equal(run.stdout.length,capacity*4);const result=Array.from({length:capacity},(_,i)=>run.stdout.readInt32LE(i*4));assert.deepEqual(result,query(doc,key,{lastWins}));
      }
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

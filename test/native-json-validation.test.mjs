import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {verifyNativeCertificate} from '../src/native-proof.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {runNativeProgram} from '../src/native-language.mjs';
import {jsonProgram,jsonEntries,packedBytes,modelCall,compileJsonWasm,createJsonWasm} from '../integration/native-json/runtime.mjs';

const program=jsonProgram(),compiled=compileJsonWasm(program),engine=createJsonWasm(compiled);
const zero=n=>Array(n).fill(0);
const invoke=(name,s,input=[],args=[])=>engine.call(name,s,input,args);
const begin=(capacity,validation=true)=>invoke(validation?'json_validate_begin':'json_stream_begin',zero(capacity));
const parse=(raw,capacity=16+10*(raw.length+1))=>invoke('json_parse',zero(capacity),packedBytes(raw),[raw.length]);
const validate=(raw,capacity=126)=>invoke('json_validate',zero(capacity),packedBytes(raw),[raw.length]);
const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const values=[null,true,false,0,-0,9007199254740991,'','ASCII','\u0000\n\t\\"',
  '\uD800','\uDC00','Русский 中文 🌍',[1,2,3],{},[],{a:[null,true,{b:'x'}],c:12},
  JSON.parse('{"__proto__":{"x":1},"constructor":0}')];
const valid=[...values.map(x=>JSON.stringify(x)), ' -12.34e+12 \n', '1e10000',
  '{"x":1,"x":2,"\\u0078":3}', '["\\uD800","\\uDC00"]'];
const invalid=['',' ','[','{','[1,]','{"x":}','{"x":1,}','[1 2]','{"x" 1}',
  'true false','01','-','1.','1e','1e+','+1','NaN','"','"\\u123"','"\\q"','"a\nb"','[]x','null\0','\uFEFF{}'];
const badUtf8=[[0x80],[0xc0,0x80],[0xc2],[0xe0,0x80,0x80],[0xed,0xa0,0x80],
  [0xf0,0x80,0x80,0x80],[0xf4,0x90,0x80,0x80],[0xf0,0x9f,0x8c],[0xff]]
  .map(b=>Buffer.from([34,...b,34]));
const corpus=[...valid,...invalid].map(x=>Buffer.from(x)).concat(badUtf8);
function outcome(s){return [s[0],s[1]];}
function assertUnpublished(s){assert.equal(s[2],0);assert.equal(s[4],-1);assert.equal(s[13],16);}
function streamed(raw,cuts,{validation=true,capacity=126,model=false}={}){
  const call=model?(name,s,input,args)=>modelCall(program,name,s,input,args):invoke;
  let s=call(validation?'json_validate_begin':'json_stream_begin',zero(capacity),[],[]),from=0;
  for(const end of cuts){
    const chunk=raw.subarray(from,end);s=call(validation?'json_validate_feed':'json_feed',s,packedBytes(chunk),[chunk.length,false]);from=end;
  }
  const tail=raw.subarray(from);
  return call(validation?'json_validate_feed':'json_feed',s,packedBytes(tail),[tail.length,true]);
}

test('the extent admission certificate proves both safety and completeness over mathematical integers',()=>{
  const receipt=JSON.parse(readFileSync(new URL('../docs/research/native-json-stream/extent-equivalence-certificate.json',import.meta.url),'utf8'));
  const checked=verifyNativeCertificate(program,'json_feed_extent',receipt.certificate);
  assert.equal(checked.status,'verified');assert.equal(checked.claim,'proven');
  for(const base of [-1n,0n,2147483646n,2147483647n,2147483648n])
    for(const start of [-1n,0n,1n,4n,5n])for(const n of [-1n,0n,1n,4n])for(const words of [-1n,0n,1n,2n]){
      const expected=base>=0n&&start>=0n&&n>=0n&&words>=0n&&base+n<=2147483647n&&start+n<=4n*words;
      assert.equal(runNativeProgram(program,'json_feed_extent',{base,start,n,words}),expected);
    }
});

test('portable JSON has a deterministic artifact with only memory imported',()=>{
  assert.equal(WebAssembly.validate(compiled.artifact.bytes),true);
  assert.deepEqual(compiled.artifact.bytes,compileJsonWasm(program).artifact.bytes);
  assert.deepEqual(WebAssembly.Module.imports(compiled.module),[{module:'env',name:'memory',kind:'memory'}]);
  assert.deepEqual(WebAssembly.Module.exports(compiled.module).map(x=>x.name),[...jsonEntries]);
});
test('verdict-only JSON agrees with the original parser and an independent UTF-8/JSON oracle',()=>{
  for(const raw of corpus){
    let accepted=true;try{JSON.parse(utf8.decode(raw));}catch{accepted=false;}
    const full=parse(raw),s=validate(raw);
    assert.deepEqual(outcome(s),outcome(full),raw.toString('hex'));
    assert.equal(s[0]===1,accepted,raw.toString('hex'));assertUnpublished(s);
    assert.deepEqual(s,modelCall(program,'json_validate',zero(s.length),packedBytes(raw),[raw.length]));
    assert.equal(Number(runNativeProgram(program,'json_node_kind',{s,node:0})),0);
  }
});
test('every two-way byte partition preserves verdicts and absolute diagnostics',()=>{
  for(const raw of corpus)for(let cut=0;cut<=raw.length;cut++){
    const s=streamed(raw,[cut]);assert.deepEqual(outcome(s),outcome(parse(raw)),raw.toString('hex')+' cut '+cut);assertUnpublished(s);
    if(cut<3)assert.deepEqual(s,streamed(raw,[cut],{model:true}));
  }
});
test('all three-way partitions of nested strings, escapes, numbers and literals share one grammar',()=>{
  for(const raw of ['{"a":[1,true]}','["é🌍",null]','"\\uD800"','-1.2e+3','[1,]'].map(x=>Buffer.from(x))){
    const expected=outcome(parse(raw));
    for(let a=0;a<=raw.length;a++)for(let b=a;b<=raw.length;b++){
      assert.deepEqual(outcome(streamed(raw,[a,b])),expected,raw.toString('hex')+' '+a+','+b);
    }
  }
});
test('retained-tape and verdict-only feeds borrow every unaligned slice without touching source storage',()=>{
  for(const raw of corpus)for(const offset of [0,1,2,3,7]){
    const envelope=Buffer.concat([Buffer.alloc(offset,255),raw,Buffer.from([255,0,255])]),input=packedBytes(envelope);
    for(const validation of [false,true]){
      const s=begin(16+10*(raw.length+1),validation),name=validation?'json_validate_feed_at':'json_feed_at';
      const expected=validation?validate(raw,s.length):parse(raw,s.length);
      const out=engine.call(name,s,input,[offset,raw.length,true],{base:128,inputBase:16384});
      assert.deepEqual(out,expected,name+' offset '+offset+' '+raw.toString('hex'));
      assert.deepEqual(Array.from(new Int32Array(engine.memory.buffer,16384,input.length)),input);
      assert.ok(new Uint8Array(engine.memory.buffer,0,128).every(x=>x===0xa5));
      assert.ok(new Uint8Array(engine.memory.buffer,128+s.length*4,64).every(x=>x===0xa5));
    }
  }
});
test('slice feeds compose arbitrary boundaries inside one unchanged packed input region',()=>{
  for(const raw of valid.map(x=>Buffer.from(x))){
    const input=packedBytes(Buffer.concat([Buffer.from([255,255,255]),raw,Buffer.from([255])])),expected=parse(raw);
    let s=begin(expected.length,false);
    for(let i=0;i<raw.length;i++)s=invoke('json_feed_at',s,input,[3+i,1,false]);
    s=invoke('json_feed_at',s,input,[3+raw.length,0,true]);assert.deepEqual(s,expected);
  }
});
test('validator workspace scales with nesting depth rather than sibling or key count',()=>{
  const raw=Buffer.from('['+Array.from({length:20000},(_,i)=>String(i)).join(',')+']');
  assert.equal(validate(raw,36)[0],1);assert.equal(validate(raw,35)[0],3);
  const object=Buffer.from('{'+Array.from({length:10000},(_,i)=>'"k'+i+'":'+i).join(',')+'}');
  assert.equal(validate(object,36)[0],1);assert.equal(validate(object,35)[0],3);
  for(const depth of [0,1,2,8,64,500]){
    const b=Buffer.from('['.repeat(depth)+'0'+']'.repeat(depth)),capacity=16+10*(depth+1);
    assert.equal(validate(b,capacity)[0],1);assert.equal(validate(b,capacity-1)[0],3);
  }
  for(const raw of [Buffer.from('null'),Buffer.from('"a"'),Buffer.from('0')]){
    assert.equal(validate(raw,26)[0],1);assert.equal(validate(raw,25)[0],3);
  }
});
test('pending and finalized validation cannot be confused with a retained tape',()=>{
  const input=packedBytes('[1,');let s=invoke('json_validate_feed',begin(36),input,[3,false]);
  assert.equal(s[0],4);assert.equal(s[15],1);
  assert.equal(Number(runNativeProgram(program,'json_node_kind',{s,node:0})),0);
  const mixed=invoke('json_feed',s,packedBytes('2]'),[2,true]);assert.equal(mixed[0],2);assertUnpublished(mixed);
  const tape=invoke('json_feed',begin(66,false),input,[3,false]);
  const other=invoke('json_validate_feed',tape,packedBytes('2]'),[2,true]);assert.equal(other[0],2);assertUnpublished(other);
  s=invoke('json_validate_feed',s,packedBytes('2]'),[2,true]);assert.equal(s[0],1);assertUnpublished(s);
  const extra=invoke('json_validate_feed',s,[],[0,true]);assert.equal(extra[0],2);assertUnpublished(extra);
  const reset=invoke('json_validate_begin',extra);assert.equal(reset[0],4);
  assert.equal(invoke('json_validate_feed',reset,packedBytes('null'),[4,true])[0],1);
});
test('s32 total admission rejects overflow without a physical trap or transition of the tape',()=>{
  for(const validation of [false,true])for(const total of [2147483646,2147483647]){
    const s=begin(36,validation);s[14]=total;s[1]=total;
    const name=validation?'json_validate_feed':'json_feed';
    for(const n of [0,1,2,3]){
      const out=invoke(name,s,[0x20202020],[n,false]);
      const canonical=modelCall(program,name,s,[0x20202020],[n,false]);assert.deepEqual(out,canonical);
      assert.equal(out[0],n<=2147483647-total?4:2);
      if(out[0]===2){assertUnpublished(out);assert.equal(out[1],total);assert.equal(out[14],total);assert.deepEqual(out.slice(16),s.slice(16));}
    }
  }
});
test('invalid extents, arena capacities and stale-mode errors are fail-closed and sticky',()=>{
  for(const validation of [false,true]){
    const name=validation?'json_validate_feed_at':'json_feed_at';
    for(const [start,n] of [[-1,1],[0,-1],[5,0],[3,2],[2147483647,0],[0,2147483647]]){
      const s=begin(36,validation),out=invoke(name,s,[0x6c6c756e],[start,n,true]);
      assert.equal(out[0],2);assertUnpublished(out);assert.deepEqual(invoke(name,out,[],[0,0,true]),out);
    }
    for(let capacity=0;capacity<16;capacity++){
      const s=begin(capacity,validation),out=invoke(name,s,[],[0,0,true]);assert.equal(out.length,capacity);if(capacity)assert.equal(out[0],3);
    }
  }
});
test('invalid physical region bounds and aliasing trap before any arena or input mutation',()=>{
  const {memory,exports}=engine;new Uint8Array(memory.buffer).fill(0x77);const before=Buffer.from(memory.buffer);
  for(const args of [[36,0,1,0,0n,1n,1],[36,0,1,4,0n,1n,1],
    [36,memory.buffer.byteLength-4,1,0,0n,1n,1],[36,0,1,0xfffffffc,0n,1n,1]]){
    assert.throws(()=>exports.json_validate_feed_at(...args),WebAssembly.RuntimeError);
    assert.deepEqual(Buffer.from(memory.buffer),before);
  }
});
test('seeded independent mutations and single-byte chunks preserve rejection offsets',()=>{
  let seed=0xc0de2026;const next=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  for(let index=0;index<160;index++){
    const value={id:next(),text:['a','é','🌍','\ud800','\n','\\','"'][next()%7],items:[next()%100,Boolean(next()%2),null]};
    const raw=Buffer.from(JSON.stringify(value));
    if(index%3===0)raw[next()%raw.length]=[0,34,92,125,255][next()%5];
    let accepted=true;try{JSON.parse(utf8.decode(raw));}catch{accepted=false;}
    const full=parse(raw),s=streamed(raw,Array.from({length:raw.length},(_,i)=>i));
    assert.equal(s[0]===1,accepted);assert.deepEqual(outcome(s),outcome(full));assertUnpublished(s);
  }
});

test('independently checked freestanding ELF executes verdicts, slices and the overflow regression',
  {skip:process.platform!=='linux'||process.arch!=='x64'},()=>{
    const dir=mkdtempSync(join(tmpdir(),'gs-json-validation-'));
    try{
      for(const name of ['json_validate','json_validate_feed_at','json_feed_at']){
        const fresh=name==='json_validate',options={regionOptions:{kind:'s32',zeroOwned:fresh},isolate:true};
        const artifact=compileNativeLinuxExecutable(program,name,options);
        assert.deepEqual(verifyNativeLinuxExecutable(program,name,artifact.image,options),artifact.manifest);
        assert.equal(artifact.manifest.runtime.interpreter,false);assert.equal(artifact.manifest.runtime.dynamicLinker,false);
        const file=join(dir,name);writeFileSync(file,artifact.image,{mode:0o700});
        function call(state,input,scalars){
          const header=8*(2+scalars.length),frame=Buffer.alloc(header+4*((fresh?0:state.length)+input.length));
          [state.length,input.length,...scalars].forEach((v,i)=>frame.writeBigInt64LE(BigInt(v),8*i));
          [...(fresh?[]:state),...input].forEach((v,i)=>frame.writeInt32LE(v,header+4*i));
          const r=spawnSync(file,[],{input:frame,env:{PATH:''},timeout:15000,maxBuffer:1024*1024});
          assert.equal(r.status,0,r.error?.message??String(r.signal));assert.equal(r.stdout.length,state.length*4);
          return Array.from({length:state.length},(_,i)=>r.stdout.readInt32LE(4*i));
        }
        for(const raw of corpus){
          const state=fresh?zero(126):begin(16+10*(raw.length+1),name==='json_validate_feed_at');
          const bytes=fresh?raw:Buffer.concat([Buffer.from([255,255,255]),raw,Buffer.from([255])]);
          const input=packedBytes(bytes),scalars=fresh?[raw.length]:[3,raw.length,1];
          assert.deepEqual(call(state,input,scalars),invoke(name,state,input,scalars));
        }
        if(!fresh){const state=begin(36,name==='json_validate_feed_at');state[14]=2147483647;
          const out=call(state,[32],[0,1,0]);assert.equal(out[0],2);assertUnpublished(out);}
      }
    }finally{rmSync(dir,{recursive:true,force:true});}
  });

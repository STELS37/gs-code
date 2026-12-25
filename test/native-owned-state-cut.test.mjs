import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import * as record from '../src/native-record-buffer.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
const fields=[{base:0,stride:4,offset:0,kind:'s32'}];
const prelude=`
fn first(s:ints)->int=ints_get(s,0,0);
fn bump(s:ints)->ints=ints_set(s,0,ints_get(s,0,0)+1);
fn step(s:ints,i:int)->ints=ints_set(s,0,ints_get(s,0,0)+1);
`;
function build(body,parameters='s:ints'){
  const program=compileNative(prelude+`fn entry(${parameters})->ints=${body};`);
  const options={fields,entries:['entry'],relocatable:true,multiRegion:true};
  const original=JSON.stringify(program),artifact=record.compileNativeRecordBuffer(program,options);
  assert.equal(JSON.stringify(program),original,'physical planning cannot mutate canonical semantics');
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(artifact.bytes),{env:{memory}}).exports.entry;
  function check(s,args={},input){
    new Uint8Array(memory.buffer).fill(0x77);new Int32Array(memory.buffer,64,s.length).set(s);
    const physical=[s.length,64],values={s,...args};
    if(input){new Int32Array(memory.buffer,4096,input.length).set(input);values.input=input;physical.push(input.length,4096);}
    for(const parameter of program.functions.at(-1).parameters.slice(input?2:1)){
      const value=args[parameter.name];physical.push(parameter.type==='bool'?Number(value):BigInt(value));
    }
    const changed=run(...physical),actual=Array.from(new Int32Array(memory.buffer,64,s.length));
    assert.deepEqual(actual,runNativeProgram(program,'entry',values).map(Number));
    assert.ok(new Uint8Array(memory.buffer,0,64).every(x=>x===0x77));
    assert.ok(new Uint8Array(memory.buffer,64+s.length*4,64).every(x=>x===0x77));
    if(input)assert.deepEqual(Array.from(new Int32Array(memory.buffer,4096,input.length)),input);
    return {actual,changed};
  }
  return {program,artifact,check,memory,run};
}

test('state-returning conditional observes a helper on the updated version without rewriting GS source',()=>{
  const x=build('let next=bump(s) in first(next)<10 ? next : ints_set(next,1,first(next))');
  for(let a=-12;a<16;a++)for(let b=-2;b<3;b++)x.check([a,b]);
  x.check([]);x.check([2]);
  assert.ok(record.nativeOwnedStateCut(x.program.functions.at(-1)));
});
test('a demanded counted producer executes once rather than once per observation or branch',()=>{
  const x=build('let next=iterate(step,n,s) in first(next)>0 && first(next)<100 ? ints_set(next,1,first(next)) : next','s:ints,n:int');
  for(const n of [0,1,2,19])for(const a of [-20,-1,0,1,99])x.check([a,0],{n});
});
test('old scalar observations survive a state cut without preserving the old collection',()=>{
  const x=build('let next=bump(s) in first(next)==first(s)+1 ? ints_set(next,1,first(s)) : next');
  for(let a=-5;a<=5;a++)assert.equal(x.check([a,99]).actual[1],a);
  const cut=record.nativeOwnedStateCut(x.program.functions.at(-1));
  assert.ok(cut);assert.ok(cut.captures.length>=1);
});
test('old observations with input-only lazy guards are captured only when demanded',()=>{
  const x=build('let next=bump(s) in (flag ? first(s)==7 : true) && first(next)>0 ? ints_set(next,1,2) : next','s:ints,flag:bool');
  for(const flag of [false,true])for(const a of [-2,0,6,7,10])x.check([a,0],{flag});
  const cut=record.nativeOwnedStateCut(x.program.functions.at(-1));assert.ok(cut);
  assert.ok(cut.captures.some(x=>x.expression.op==='if'&&x.expression.args[0].name==='flag'));
  const guarded=build('let next=bump(s) in (flag ? first(s)>0 && first(next)>0 : first(next)>0) ? next : ints_set(next,1,2)','s:ints,flag:bool');
  for(const flag of [false,true])for(const a of [-2,0,7])guarded.check([a,0],{flag});
  assert.ok(record.nativeOwnedStateCut(guarded.program.functions.at(-1)).captures.some(x=>x.guarded));
});
test('borrowed regions remain read-only while the private first region advances',()=>{
  const x=build('let next=ints_set(s,0,ints_get(input,0,0)) in first(next)>first(s) ? ints_set(next,1,ints_get(input,1,0)) : next','s:ints,input:ints');
  for(const a of [-3,0,5])for(const b of [-5,0,8])x.check([a,42],{},[b,17]);
  const before=Buffer.from(x.memory.buffer);
  assert.throws(()=>x.run(2,64,2,64),WebAssembly.RuntimeError);
  assert.deepEqual(Buffer.from(x.memory.buffer),before);
});
test('the physical update marker preserves conditional identity producers',()=>{
  const x=build('let next=flag ? ints_set(s,0,1) : s in first(next)==1 ? next : ints_set(next,1,2)','s:ints,flag:bool');
  assert.equal(x.check([1,0],{flag:false}).changed,0);
  assert.equal(x.check([0,0],{flag:false}).changed,1);
  assert.equal(x.check([0,0],{flag:true}).changed,1);
  assert.equal(x.check([1,0],{flag:true}).changed,1);
});
test('genuinely escaping old collections, competing producers and unresolved post-state guards stay rejected',()=>{
  const bodies=[
    'let next=bump(s) in first(next)>0 ? next : s',
    'first(bump(s))>first(ints_set(s,0,4)) ? bump(s) : s',
    'let next=bump(s) in first(next)>0 ? ints_set(next,1,first(s)) : next',
    'let next=bump(s) in flag && first(next)>0 ? next : s'
  ];
  for(const body of bodies){
    const program=compileNative(prelude+`fn entry(s:ints,flag:bool)->ints=${body};`);
    assert.equal(record.nativeOwnedStateCut?.(program.functions.at(-1)),undefined,body);
    assert.throws(()=>record.compileNativeRecordBuffer(program,{fields,entries:['entry'],relocatable:true,multiRegion:true}),/old collection|exclusive|linear|projection/,body);
  }
});
test('an already admitted direct observation retains its prior projection path',()=>{
  const program=compileNative(prelude+'fn entry(s:ints)->ints=let next=bump(s) in ints_get(next,0,0)<10 ? next : ints_set(next,1,2);');
  assert.equal(record.nativeOwnedStateCut?.(program.functions.at(-1)),undefined);
  const a=record.compileNativeRecordBuffer(program,{fields,entries:['entry'],relocatable:true,multiRegion:true});
  assert.deepEqual(a.bytes,record.compileNativeRecordBuffer(program,{fields,entries:['entry'],relocatable:true,multiRegion:true}).bytes);
});
test('physical range checks still reject an unrepresentable new version',()=>{
  const x=build('let next=bump(s) in first(next)>0 ? next : ints_set(next,1,2)');
  new Int32Array(x.memory.buffer,64,2).set([2147483647,0]);
  assert.throws(()=>x.run(2,64),WebAssembly.RuntimeError);
});
test('ordinary update chains and scalar-dependent write indices consume one private version',()=>{
  for(const body of [
    'let next=bump(s) in ints_set(next,1,first(next))',
    'let next=iterate(step,n,s) in ints_set(ints_set(next,1,first(next)),2,first(s))',
    'let next=bump(s) in ints_set(next,first(next),first(next)+first(s))',
    'let next=bump(s) in ints_set(next,1,flag ? first(next) : first(next)+first(s))'
  ]){
    const x=build(body,'s:ints,n:int,flag:bool');
    for(const flag of [false,true])for(const n of [0,1,4])for(const a of [-2,0,1,3,9])x.check([a,19,-7],{n,flag});
    assert.ok(record.nativeOwnedStateCut(x.program.functions.at(-1)),body);
  }
});
test('overlapping captures preserve nested lazy demand instead of treating every descendant as mandatory',()=>{
  const rejected=compileNative(prelude+'fn entry(s:ints,flag:bool)->ints=let next=bump(s) in first(next)==(flag?first(s):0) ? ints_set(next,1,first(s)) : next;');
  assert.equal(record.nativeOwnedStateCut(rejected.functions.at(-1)),undefined);
  assert.throws(()=>record.compileNativeRecordBuffer(rejected,{fields,entries:['entry'],relocatable:true,multiRegion:true}),/old collection/);
  const accepted=build('let next=bump(s) in first(next)==(flag?first(s):first(s)+1) ? ints_set(next,1,first(s)) : next','s:ints,flag:bool');
  for(const flag of [false,true])for(const a of [-3,0,4])accepted.check([a,19],{flag});
});
test('the shared scalar cut also recognizes demanded descendants of overlapping captures',()=>{
  const p=compileNative(prelude+'fn entry(s:ints)->int=first(bump(s))==first(s)+1 ? first(s) : 0;');
  assert.ok(record.nativeOwnedScalarCut(p.functions.at(-1)));
  const a=record.compileNativeRecordBuffer(p,{fields,entries:['entry'],ownedScalarEntries:true});
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory}}).exports.entry;
  for(const first of [-7,0,9]){new Int32Array(memory.buffer,0,2).set([first,0]);assert.equal(Number(run(2)),first);}
});
test('independently checked x86 ELF executes the same state cut and old-value capture',
  {skip:process.platform!=='linux'||process.arch!=='x64'},()=>{
    const program=compileNative(prelude+'fn entry(s:ints,n:int)->ints=let next=iterate(step,n,s) in first(next)>=first(s) ? ints_set(next,1,first(s)) : next;');
    const options={regionOptions:{kind:'s32'},isolate:true},a=compileNativeLinuxExecutable(program,'entry',options);
    assert.deepEqual(verifyNativeLinuxExecutable(program,'entry',a.image,options),a.manifest);
    const root=mkdtempSync(join(tmpdir(),'gs-owned-state-cut-')),file=join(root,'entry');
    try{writeFileSync(file,a.image,{mode:0o700});
      for(const n of [0,1,17])for(const first of [-10,0,7]){
        const frame=Buffer.alloc(24);frame.writeBigInt64LE(2n);frame.writeBigInt64LE(BigInt(n),8);frame.writeInt32LE(first,16);frame.writeInt32LE(999,20);
        const r=spawnSync(file,[],{input:frame,env:{PATH:''},timeout:10000});assert.equal(r.status,0);assert.equal(r.stdout.length,8);
        assert.deepEqual([r.stdout.readInt32LE(0),r.stdout.readInt32LE(4)],[first+n,first]);
      }
    }finally{rmSync(root,{recursive:true,force:true});}
  });

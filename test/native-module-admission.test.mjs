import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {compileNativeDelta,runNativeProgram} from '../src/native-language.mjs';
import {nativeGraphSchema} from '../src/native-program-codec.mjs';
import {compileNativeModules,selectNativeModuleProgram} from '../src/native-source.mjs';
import {openNativeProgramJournal} from '../src/native-program-journal.mjs';

const seed=()=>compileNativeModules([{path:'old.gs',source:'fn f(x:int)->int=x+1;'}],{schema:nativeGraphSchema});
const config={indexCheckpointMinRecords:1,indexCheckpointMaxRatio:1};
const temp=t=>{const d=mkdtempSync(path.join(tmpdir(),'gs-dynamic-mod-'));t.after(()=>rmSync(d,{recursive:true,force:true}));return d;};
const mod=(path,source)=>({path,source});
const one=mod('one.gs','fn g(x:int)->int=f(x)+3;'),two=mod('two.gs','fn h(x:int)->int=g(x)*2;');
const evaluate=(program,name,x)=>String(runNativeProgram(program,name,{x:String(x)}));

test('admit dependency-ordered modules against the edited head; pin ownership to durable graph revisions',t=>{
  const dir=temp(t),{program,moduleLayout}=seed();
  let s=openNativeProgramJournal(dir,config);t.after(()=>s.close());
  s.initialize(program,{moduleLayout});s.commit(0,compileNativeDelta(program,'f=x+10;'));
  const done=s.admitModules(1,[one,two]);
  assert.equal(done.revision,2);const before=s.checkout(1).program,after=s.checkout(2).program;
  assert.equal(after.functions[0].semanticHash,before.functions[0].semanticHash);
  assert.deepEqual(s.moduleLayout(0),moduleLayout);assert.equal(s.moduleLayoutRevision(1),0);
  const second=s.moduleLayout(2);assert.equal(second.semanticHash,after.semanticHash);
  assert.deepEqual(second.modules.map(m=>m.declarations),[['f'],['g'],['h']]);
  assert.equal(evaluate(after,'h',1),'28');
  s.commit(2,compileNativeDelta(after,'g=x-2;'));
  s.admitModules(3,[mod('three.gs','fn k(x:int)->int=h(x);')]);
  assert.equal(evaluate(s.head().program,'k',1),'-2');
  s.compact();s.close();s=openNativeProgramJournal(dir,config);
  assert.deepEqual([0,1,2,3,4].map(r=>s.moduleLayoutRevision(r)),[0,0,2,2,4]);
  assert.deepEqual(s.moduleLayout(1),moduleLayout);assert.deepEqual(s.moduleLayout(3),second);
  const latest=s.moduleLayout();latest.modules.length=0;assert.equal(s.moduleLayout().modules.length,4);
  const closed=selectNativeModuleProgram(s.moduleLayout(3),s.checkout(2).program,s.checkout(3).program,['two.gs']);
  assert.equal(evaluate(closed,'h',1),'-2');assert.throws(()=>s.moduleLayout(6),/revision/);
});

test('admission boundary rejects ambiguous identities, rewrites, bad paths and partial batches without changing history',t=>{
  const dir=temp(t),{program,moduleLayout}=seed(),s=openNativeProgramJournal(dir,config);t.after(()=>s.close());
  s.initialize(program,{moduleLayout});
  for(const bad of [[one,mod('bad.gs','fn broken(x:int)->int=missing(x);')],
    [mod('old.gs',one.source)],[one,one],[mod('other.gs','fn f(x:int)->int=x;')],
    [mod('other.gs','f=x+1; fn g(x:int)->int=f(x);')],[mod('empty.gs','// comments')],
    [mod('../escape.gs',one.source)],[mod('/root.gs',one.source)],[mod('nested\\escape.gs',one.source)]])
    assert.throws(()=>s.admitModules(0,bad));
  assert.equal(s.stats().revisions,1);assert.deepEqual(s.moduleLayout(),moduleLayout);
  const ok=s.admitModules(0,[one]);assert.equal(ok.revision,1);
  assert.throws(()=>s.admitModules(0,[two]),e=>e.code==='GS_NATIVE_STALE_REVISION');
  let h=s.head().program;
  const forged=compileNativeDelta(h,'f=x+2; fn h(x:int)->int=g(x);');
  assert.throws(()=>s.commit(1,forged,undefined,{moduleLayout:{...s.moduleLayout(),semanticHash:forged.semanticHash,
    modules:[...s.moduleLayout().modules,{path:'two.gs',declarations:['h']}]}}),/preserve/);
  assert.equal(s.stats().revisions,2);
  s.commit(1,compileNativeDelta(h,'fn legacy(x:int)->int=f(x);'));
  assert.throws(()=>s.admitModules(2,[two]),/ownership differs/);
  assert.equal(s.stats().revisions,3);
});

test('admission attributes generated steps to the supplying module; a later reuse does not transfer ownership',t=>{
  const dir=temp(t),{program,moduleLayout}=seed(),s=openNativeProgramJournal(dir,config);t.after(()=>s.close());
  s.initialize(program,{moduleLayout});
  s.admitModules(0,[mod('a.gs','fn a(xs:ints)->ints=map(xs,fn(x)=>x+2);'),
    mod('b.gs','fn b(xs:ints)->ints=map(xs,fn(x)=>x+2);')]);
  const owners=s.moduleLayout().modules;
  assert.equal(owners[1].declarations[0],'a');assert.match(owners[1].declarations[1],/^gs_step_/);
  assert.deepEqual(owners[2].declarations,['b']);
});

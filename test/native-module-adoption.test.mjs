import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {compileNativeDelta,runNativeProgram} from '../src/native-language.mjs';
import {nativeGraphSchema} from '../src/native-program-codec.mjs';
import {compileNativeModules,projectStoredNativeModules,selectNativeModuleProgram,prepareNativeModuleReconciliation} from '../src/native-source.mjs';
import {openNativeProgramJournal} from '../src/native-program-journal.mjs';

const mod=(path,source)=>({path,source});
const assign=(path,...declarations)=>({path,declarations});
function fixture(t){
  const {program,moduleLayout}=compileNativeModules([mod('core.gs','fn a(x:int)->int=x+1;'),
    mod('api.gs','fn b(x:int)->int=a(x);')],{schema:nativeGraphSchema});
  const dir=mkdtempSync(path.join(tmpdir(),'gs-owner-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const open=()=>openNativeProgramJournal(dir,{indexCheckpointMinRecords:1});
  const store=open();t.after(()=>store.close());store.initialize(program,{moduleLayout});
  const modified=compileNativeDelta(program,'fn helper(x:int)->int=x+7; fn twice(x:int)->int=helper(x)*2; b=twice(x);');
  store.commit(0,modified);return {store,open,modified,moduleLayout};
}

test('historically unowned functions receive explicit coordinates without changing the program root',t=>{
  const {store:s,open,modified,moduleLayout}=fixture(t);
  const extra=mod('new.gs','fn call(x:int)->int=b(x);');
  assert.throws(()=>s.admitModules(1,[extra]),/explicitly adopt.*helper, twice/);
  const prior=s.head(),objects=s.stats().objects;
  const accepted=s.adoptModuleOwnership(1,[assign('api.gs','helper'),assign('helpers.gs','twice')]);
  assert.equal(accepted.revision,2);assert.equal(accepted.root,prior.root);assert.equal(accepted.semanticHash,modified.semanticHash);
  assert.equal(accepted.inserted,0);assert.equal(s.stats().objects,objects);
  assert.equal(s.moduleLayoutRevision(1),0);assert.deepEqual(s.moduleLayout(1),moduleLayout);
  const certified=s.moduleLayout(2);
  assert.deepEqual(certified.modules.map(m=>m.declarations),[['a'],['b','helper'],['twice']]);
  assert.equal(projectStoredNativeModules(certified,s.checkout(2).program,modified).modules.length,3);
  assert.equal(s.admitModules(2,[extra]).revision,3);
  const p=s.checkout(3).program;
  assert.equal(runNativeProgram(selectNativeModuleProgram(s.moduleLayout(3),p,p,['new.gs']),'call',{x:3n}),20n);
  s.compact();const cold=open();t.after(()=>cold.close());
  assert.deepEqual([0,1,2,3].map(r=>cold.moduleLayoutRevision(r)),[0,0,2,3]);
  assert.deepEqual(cold.moduleLayout(2),certified);
});
test('partial, unknown, reassigning, order-changing or stale adoptions fail without writes',t=>{
  const {store:s,modified}=fixture(t),before=s.stats();
  for(const [spec,re] of [
    [[assign('api.gs','helper')],/missing explicit owner for twice/],
    [[assign('api.gs','absent','helper','twice')],/unknown declaration/],
    [[assign('api.gs','a','helper','twice')],/already owned/],
    [[assign('api.gs','helper','helper','twice')],/already owned/],
    [[assign('core.gs','helper','twice')],/canonical module order/],
    [[assign('../bad.gs','helper','twice')],/invalid ownership/]
  ])assert.throws(()=>s.adoptModuleOwnership(1,spec),re);
  assert.throws(()=>s.adoptModuleOwnership(0,[assign('api.gs','helper','twice')]),e=>e.code==='GS_NATIVE_STALE_REVISION');
  assert.deepEqual(s.stats(),before);
  const evil={...s.moduleLayout(),semanticHash:modified.semanticHash,
    modules:[assign('core.gs','a','b'),assign('api.gs','helper','twice')]};
  assert.throws(()=>s.commit(1,modified,undefined,{moduleLayout:evil}),/cannot reassign owned declaration b/);
  assert.deepEqual(s.stats(),before);
  s.adoptModuleOwnership(1,[assign('legacy.gs','helper','twice')]);
  assert.throws(()=>s.adoptModuleOwnership(2,[assign('other.gs','twice')]),/already owned/);
  assert.equal(s.stats().revisions,3);
});

test('source reconciliation updates a complete closure and retains independent accepted modules',()=>{
  const base=compileNativeModules([mod('core.gs','fn a(x:int)->int=x+1;'),
    mod('legacy.gs','fn old(x:int)->int=x*3;'),
    mod('api.gs','fn b(x:int)->int=a(x);')],{schema:nativeGraphSchema});
  const incoming=[mod('core.gs','fn a(x:int)->int=x+2; fn helper(x:int)->int=x*2;'),
    mod('api.gs','fn b(x:int)->int=helper(a(x));'),
    mod('extra.gs','fn c(x:int)->int=b(x)+1;')];
  const next=prepareNativeModuleReconciliation(base.moduleLayout,base.program,incoming);
  assert.deepEqual(next.moduleLayout.modules.map(m=>m.path),['core.gs','legacy.gs','api.gs','extra.gs']);
  assert.deepEqual(next.plan.changed.map(x=>x.name),['a','b']);
  assert.deepEqual(next.plan.added.map(x=>x.name),['helper','c']);
  assert.deepEqual(next.plan.preservedModules,['legacy.gs']);
  assert.equal(next.program.functions.find(f=>f.name==='old').semanticHash,base.program.functions.find(f=>f.name==='old').semanticHash);
  assert.equal(runNativeProgram(next.program,'c',{x:3n}),11n);
  const again=prepareNativeModuleReconciliation(base.moduleLayout,base.program,incoming);
  assert.deepEqual(again.plan,next.plan);
  assert.deepEqual(again.moduleLayout,next.moduleLayout);
  const selected=selectNativeModuleProgram(next.moduleLayout,next.program,next.program,['core.gs','api.gs','extra.gs']);
  assert.equal(selected.semanticHash,compileNativeModules(incoming,{schema:nativeGraphSchema}).program.semanticHash);
  assert.throws(()=>prepareNativeModuleReconciliation(base.moduleLayout,base.program,[mod('core.gs','fn other()->int=1;')]),/omitted owned declaration/);
  assert.throws(()=>prepareNativeModuleReconciliation(base.moduleLayout,base.program,[mod('extra.gs','fn old(x:int)->int=x;')]),/moved owned declaration/);
});

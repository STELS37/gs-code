import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {openNativeProgramJournal} from '../src/native-program-journal.mjs';
import {nativeGraphSchema} from '../src/native-program-codec.mjs';
import {compileNativeDelta,runNativeProgram} from '../src/native-language.mjs';
import {compileNativeModules,selectNativeModuleProgram} from '../src/native-source.mjs';
import {prepareNativeModuleCohort,publishNativeModuleCohort,compareNativeCohortGraphs,reconstructNativeCohortSnapshot} from '../src/native-module-cohort.mjs';

const m=(path,source,dependsOn=[])=>({path,source,dependsOn});
const fixture=(t,seed)=>{
 const dir=mkdtempSync(path.join(tmpdir(),'gs-cohort-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const open=()=>openNativeProgramJournal(dir,{indexCheckpointMinRecords:1}),s=open();t.after(()=>s.close());
 s.initialize(seed.program,{moduleLayout:seed.moduleLayout});return {s,open};
};
const ext=(base,request)=>prepareNativeModuleCohort(request,{baseline:base.program,moduleLayout:base.moduleLayout});
const E=(code,predicate=()=>true)=>e=>e.code===code&&predicate(e);
const ax=m('a.gs','fn ag(xs:ints)->ints=map(xs,fn(x)=>x+2);');
const bx=m('b.gs','fn bg(xs:ints)->ints=map(xs,fn(v)=>v+2);');
const cx=m('c.gs','fn cg(xs:ints)->ints=bg(ag(xs));',['b.gs','a.gs']);
const scalar=m('0.gs','fn base(x:int)->int=x+4;');

test('clean cohort, hot epochs and reversed request have one rooted program and one owner for reused lowering',t=>{
 const seed=prepareNativeModuleCohort([scalar]),{s,open}=fixture(t,seed);
 const first=publishNativeModuleCohort(s,0,[ax]);assert.equal(first.accepted.revision,1);
 const r=publishNativeModuleCohort(s,1,[cx,bx]);assert.equal(r.accepted.revision,2);
 const hot={program:s.head().program,moduleLayout:s.moduleLayout(2)},clean=prepareNativeModuleCohort([cx,bx,scalar,ax]);
 assert.equal(compareNativeCohortGraphs(clean.program,hot.program).relation,'same-identity');assert.deepEqual(clean.moduleLayout,hot.moduleLayout);
 assert.deepEqual(r.plan.imports,[{path:'b.gs',declared:[],observed:[]},{path:'c.gs',declared:['a.gs','b.gs'],observed:['a.gs','b.gs']}]);
 const h=first.plan.helpers[0];
 assert.deepEqual(h.usedBy,['a.gs']);assert.equal(h.owner,'a.gs');assert.equal(h.introduced,true);
 assert.deepEqual(r.plan.helpers,[{name:h.name,owner:'a.gs',introduced:false,usedBy:['b.gs']}]);
 assert.deepEqual(clean.plan.helpers[0].usedBy,['a.gs','b.gs']);assert.deepEqual(hot.moduleLayout.modules[1].declarations,['ag',h.name]);
 assert.deepEqual(runNativeProgram(hot.program,'cg',{xs:[1n,2n]}),[5n,6n]);
 const old=compileNativeModules([scalar,ax,bx,cx],{schema:nativeGraphSchema});
 assert.deepEqual(compareNativeCohortGraphs(old.program,hot.program).different,[]);
 assert.equal(compareNativeCohortGraphs(old.program,hot.program).relation,'same-declarations-different-order');
 assert.equal(reconstructNativeCohortSnapshot(hot.moduleLayout,hot.program).program.semanticHash,hot.program.semanticHash);
 const legacySeed=fixture(t,old).s;const next=publishNativeModuleCohort(legacySeed,0,[m('z.gs','fn z(x:int)->int=base(x);',['0.gs'])]);assert.equal(next.accepted.revision,1);
 assert.deepEqual(legacySeed.checkout(0).program,old.program);assert.deepEqual(legacySeed.moduleLayout(0),old.moduleLayout);
 s.compact();const cold=open();t.after(()=>cold.close());
 for(const rev of [0,1,2]){assert.equal(cold.moduleLayoutRevision(rev),rev);assert.equal(reconstructNativeCohortSnapshot(cold.moduleLayout(rev),cold.checkout(rev).program).program.semanticHash,cold.checkout(rev).program.semanticHash);}
});

test('valid mutually importing owners compile in one CAS, missing import diagnostics identify both endpoints',t=>{
 const seed=prepareNativeModuleCohort([scalar]),{s}=fixture(t,seed);
 const a=m('a.gs','fn a0(x:int)->int=base(x); fn a1(x:int)->int=b0(x);',['0.gs','b.gs']);
 const b=m('b.gs','fn b0(x:int)->int=a0(x);',['a.gs']);
 const initial=s.stats();
 assert.throws(()=>publishNativeModuleCohort(s,0,[a,{...b,dependsOn:[]}]),E('GS_COHORT_IMPORT_MISSING',e=>e.details.caller==='b0'&&e.details.callee==='a0'&&e.details.dependency==='a.gs'));
 assert.throws(()=>publishNativeModuleCohort(s,0,[a,m('b.gs',b.source,['ghost.gs'])]),E('GS_COHORT_UNKNOWN_MODULE'));
 assert.deepEqual(s.stats(),initial);
 publishNativeModuleCohort(s,0,[b,a]);assert.equal(runNativeProgram(s.head().program,'a1',{x:38n}),42n);
 assert.throws(()=>publishNativeModuleCohort(s,0,[m('c.gs','fn c(x:int)->int=x;')]),E('GS_NATIVE_STALE_REVISION'));
 assert.throws(()=>prepareNativeModuleCohort([m('a.gs','fn a(x:int)->int=b(x);',['b.gs']),m('b.gs','fn b(x:int)->int=a(x);',['a.gs'])]),/recursive/);
});

test('foreign semantic requirements inside shared anonymous steps remain explicit imports',()=>{
 const seed=prepareNativeModuleCohort([scalar]);
 const a=m('a.gs','fn aa(xs:ints)->ints=map(xs,fn(x)=>base(x));',['0.gs']);
 const b=m('b.gs','fn bb(xs:ints)->ints=map(xs,fn(v)=>base(v));',['0.gs']);
 const before=ext(seed,[a]);assert.throws(()=>ext(before,[{...b,dependsOn:[]}]),E('GS_COHORT_IMPORT_MISSING',e=>e.details.dependency==='0.gs'));
 const allowed=ext(before,[b]);assert.deepEqual(allowed.plan.imports[0].observed,['0.gs']);assert.deepEqual(allowed.plan.helpers[0].usedBy,['b.gs']);
 assert.equal(allowed.plan.helpers[0].owner,'a.gs');
 const selected=selectNativeModuleProgram(allowed.moduleLayout,allowed.program,allowed.program,['b.gs']);
 assert.deepEqual(runNativeProgram(selected,'bb',{xs:[1n,3n]}),[5n,7n]);
});

test('stable mistaken-prefix and incompatible schema/order distinctions, legacy adoption required',t=>{
 const faux=m('a.gs','fn gs_step_fake(x:int)->int=x+1;'),base=prepareNativeModuleCohort([faux]),{s}=fixture(t,base);
 assert.deepEqual(base.plan.helpers,[]);
 assert.throws(()=>ext(base,[m('b.gs','fn b(x:int)->int=gs_step_fake(x);')]),E('GS_COHORT_IMPORT_MISSING'));
 assert.equal(compareNativeCohortGraphs(base.program,prepareNativeModuleCohort([m('a.gs','fn gs_step_fake(x:int)->int=x+2;')]).program).relation,'different-declarations-or-schema');
 s.commit(0,compileNativeDelta(base.program,'fn orphan(x:int)->int=x;'));
 assert.throws(()=>publishNativeModuleCohort(s,1,[m('b.gs','fn b(x:int)->int=x;')]),/explicitly adopt/);
 assert.throws(()=>reconstructNativeCohortSnapshot(s.moduleLayout(1),s.checkout(1).program),/explicitly adopt/);
 s.adoptModuleOwnership(1,[{path:'orphan.gs',declarations:['orphan']}]);
 publishNativeModuleCohort(s,2,[m('b.gs','fn b(x:int)->int=orphan(x);',['orphan.gs'])]);
 assert.deepEqual([0,1,2,3].map(r=>s.moduleLayoutRevision(r)),[0,0,2,3]);
});

test('historical owners are never reordered to mimic a clean lexicographic load',()=>{
 const z=m('z.gs','fn zz(x:int)->int=x;'),a=m('a.gs','fn aa(x:int)->int=x;');
 const historical=ext(prepareNativeModuleCohort([z]),[a]),newEra=prepareNativeModuleCohort([a,z]);
 assert.equal(compareNativeCohortGraphs(historical.program,newEra.program).relation,'same-declarations-different-order');
 assert.equal(reconstructNativeCohortSnapshot(historical.moduleLayout,historical.program).program.semanticHash,historical.program.semanticHash);
 assert.deepEqual(historical.moduleLayout.modules.map(m=>m.path),['z.gs','a.gs']);
});

test('path, unknown import, duplicate inputs and empty per-module source all fail closed',()=>{
 for(const [req,code] of [
  [[m('../x.gs','fn x(x:int)->int=x;')],'GS_COHORT_INPUT'],
  [[m('x.gs','fn x(x:int)->int=x;',['x.gs'])],'GS_COHORT_INPUT'],
  [[scalar,scalar],'GS_COHORT_DUPLICATE'],[[scalar,m('x.gs','// empty')],'GS_COHORT_EMPTY']
 ])assert.throws(()=>prepareNativeModuleCohort(req),E(code));
});

test('optional root pin rejects wrong same-revision history before publication',t=>{
 const seed=prepareNativeModuleCohort([scalar]),{s}=fixture(t,seed),head=s.head(),before=s.stats();
 assert.throws(()=>publishNativeModuleCohort(s,0,[ax],{expectedRoot:'0'.repeat(64)}),E('GS_COHORT_BASE_MISMATCH'));
 assert.deepEqual(s.stats(),before);const ok=publishNativeModuleCohort(s,0,[ax],{expectedRoot:head.root});
 assert.equal(ok.plan.priorRoot,head.root);assert.equal(ok.plan.priorRevision,0);assert.equal(ok.plan.priorLayoutRevision,0);
});

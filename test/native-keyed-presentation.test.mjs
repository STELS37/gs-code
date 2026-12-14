import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {createNativeKeyedProjection,planNativeKeyedChange} from "../src/native-keyed-presentation.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
import {createNativeTerminalSession} from "../src/native-app-terminal.mjs";
import {expectedNativeVisual} from "../src/native-visual-review.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
const model=readFileSync(new URL("../examples/native-keyed-app.gs",import.meta.url),"utf8");
const initial=JSON.parse(readFileSync(new URL("../examples/native-keyed-app.initial.json",import.meta.url),"utf8"));
const source=compileNativeApplicationModel(model);
const repeat=source.presentation.children.find(n=>n.kind==="repeat");
const huge="9007199254740993";
function replay(old,change){
  const keys=old.filter(k=>!change.removed.includes(k));
  for(const p of change.placements){
    const i=keys.indexOf(p.key);if(i>=0)keys.splice(i,1);
    const at=p.before===null?keys.length:keys.indexOf(p.before);
    assert.ok(at>=0);keys.splice(at,0,p.key);
  }
  return keys;
}
test("keyed diff retains an optimal increasing subsequence and exact keys",()=>{
  const p=createNativeKeyedProjection(repeat);p.reconcile(initial.keys);
  const original=p.get(huge),plan=original.children[0].composition;
  const change=p.reconcile(["-4",huge,"17","55",huge]);
  assert.deepEqual(change.keys,["-4",huge,"17","55"]);
  assert.equal(p.get(huge),original);assert.equal(p.get("55").children[0].composition,plan);
  assert.equal(change.added.length,1);assert.equal(change.moved,2);
  p.reconcile(["17"]);p.reconcile([huge,"17"]);assert.notEqual(p.get(huge),original);
  let seed=4321;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<250;i++){
    const old=[...new Set(Array.from({length:rand(18)},()=>String(rand(12)-6)))];
    const input=Array.from({length:rand(18)},()=>String(rand(12)-6));
    const next=[...new Set(input)],d=planNativeKeyedChange(old,input);
    assert.deepEqual(replay(old,d),next);
    const retained=next.filter(k=>old.includes(k)).map(k=>old.indexOf(k));
    const length=retained.map((n,j)=>1+Math.max(0,...retained.slice(0,j).map((x,k)=>x<n?lengthDummy(k):0)));
    function lengthDummy(k){
      const prior=retained.slice(0,k);
      return 1+Math.max(0,...prior.map((x,j)=>x<retained[k]?lengthDummy(j):0));
    }
    assert.equal(d.moved,retained.length-Math.max(0,...length));
  }
});
test("typed collection values survive no-op transactions, native journal and SQLite",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-keyed-state-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for(const [name,backend] of [["sqlite","sqlite"],["journal","native"]]){
    const file=path.join(dir,name);
    let store=openNativeStateStore(file,source.state,{backend});
    store.initialize(initial);
    const next=["-4",huge,"17","55"];
    const apply=(revision,keys)=>store.apply({expectedRevision:revision,operation:"replace",arguments:{next:keys,total:"7"}});
    assert.equal(apply(0,next).writtenFields,2);
    assert.equal(apply(1,[...next]).writtenFields,0);
    const snapshot=store.snapshot();assert.deepEqual(snapshot.state.keys,next);store.close();
    store=openNativeStateStore(file,source.state,{backend});
    assert.deepEqual(store.snapshot(),snapshot);
    assert.equal(store.preview({expectedRevision:2,operation:"replace",arguments:{next:[],total:"-1"}}).status,"rejected");
    assert.deepEqual(store.snapshot(),snapshot);store.close();
  }
});
test("collection changes expand only retained global slots and bind exact operation identity",async()=>{
  const app=await createNativeApplication({model,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const session=createNativeLocalAppSession(app);
    assert.equal(session.collectionInstances("entities").length,3);
    assert.equal(session.invoke("preview","choose:"+huge,{amount:"5"}).result.after.chosen,huge);
    assert.equal(app.snapshot().revision,0);
    assert.throws(()=>session.invoke("apply","choose:"+huge,{amount:"5",key:"17"}),/cannot be overridden/);
    const old=session.collectionInstances("entities")[0];
    const result=session.invoke("apply","edit_keys",{next:["-4","17","55","17"],total:"12"});
    assert.equal(result.result.status,"applied");assert.equal(session.collectionInstances("entities")[1],old);
    const c=result.collections[0];assert.deepEqual(c.keys,["-4","17","55"]);assert.deepEqual(c.removed,[huge]);
    assert.deepEqual(c.added.map(i=>i.key),["55"]);
    assert.deepEqual(result.updates.filter(u=>u.id.startsWith("total_copy:")).map(u=>u.id).sort(),["total_copy:-4","total_copy:17"]);
    assert.equal(c.added[0].slots.find(s=>s.id==="total_copy:55").value,"12");
    assert.throws(()=>session.invoke("apply","choose:"+huge,{amount:"3"}),/hidden action/);
    session.invoke("apply","choose:55",{amount:"3"});
    assert.equal(app.snapshot().state.chosen,"55");
    assert.equal(app.snapshot().state.total,"15");
    const expected=expectedNativeVisual(app.contract,app.snapshot());
    assert.equal(expected.filter(n=>n.kind==="action"&&n.id.startsWith("choose:")).length,3);
    assert.deepEqual(expected.find(n=>n.id==="choose:55").controls.map(c=>c.key),["input:amount","button:preview","button:apply"]);
    assert.match(createNativeTerminalSession(app).render(),/\[choose:55\] Select entity \(amount:int\)/);
  }finally{app.close();}
});
test("native renderer lifecycle carries only added instances and releases removed raster scenes",async()=>{
  const app=await createNativeApplication({model,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const protocol=createNativeRendererProtocol(app,{reduced:true,adaptive:true});
    const init=protocol.initialize();assert.equal(init.collections[0].instances.length,3);assert.equal(init.raster.length,3);
    const invoke=(id,revision,action,args)=>protocol.receive({id,type:"invoke",revision,mode:"apply",action,arguments:args});
    const replace=invoke(1,0,"edit_keys",{next:["-4","17","55"],total:"1"});
    assert.equal(replace.status,"applied");assert.deepEqual(replace.collections[0].removed,[huge]);
    assert.deepEqual(replace.raster.map(r=>r.id),["marker:55"]);
    assert.equal(invoke(2,1,"choose:"+huge,{amount:"1"}).status,"invalid");
    assert.equal(invoke(3,1,"choose:55",{amount:"2"}).status,"applied");
    assert.equal(app.snapshot().state.total,"3");
    const empty=invoke(4,2,"edit_keys",{next:[],total:"0"});
    assert.equal(empty.status,"applied");assert.equal(empty.collections[0].removed.length,3);
    assert.equal(protocol.initialize().collections[0].instances.length,0);
    assert.equal(protocol.initialize().raster,undefined);
  }finally{app.close();}
});

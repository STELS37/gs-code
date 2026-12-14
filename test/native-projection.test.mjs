import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel,createNativeProjection} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";

const source=[
  "state x:int; state y:int; state frozen:bool;",
  "invariant before.x >= 0;",
  "view final:int = view.sum * 2;",
  "view sum:int = view.left + view.right;",
  "view left:int = state.x + 1;",
  "view right:int = state.x * 2;",
  "view positive:bool = state.x > 0;",
  "view stable:bool = view.positive;",
  "view unrelated:int = state.y * 3;",
  "view constant:int = 42;",
  "op inc(v:int) requires arg.v >= 0 set x = before.x + arg.v ensures after.x >= before.x;",
  "op inc_y(v:int) set y = before.y + arg.v ensures after.y == before.y + arg.v;",
  "op freeze(v:bool) set frozen = arg.v ensures after.frozen == arg.v;"
].join("\n");
const initial={x:"2",y:"5",frozen:false};
const at=(app,head,operation,args={},response="delta")=>({contractHash:app.contract.contractHash,expectedRevision:head.revision,expectedStateHash:head.stateHash,operation,arguments:args,response});
const parsed=()=>parseNativeStateSource(source,{withViews:true});

test("reactive views have canonical typed identity, forward references and exact graph dependencies",()=>{
  const text=compileNativeApplicationModel(source),raw=parsed(),structured=compileNativeApplicationModel(raw);
  assert.deepEqual(text.graph,structured.graph);
  const shuffled=compileNativeApplicationModel({...raw,views:raw.views.slice().reverse()});
  assert.deepEqual(text.graph,shuffled.graph);
  const names=text.graph.views.map(v=>v.name);
  assert.ok(names.indexOf("left")<names.indexOf("sum"));
  assert.ok(names.indexOf("right")<names.indexOf("sum"));
  assert.ok(names.indexOf("sum")<names.indexOf("final"));
  assert.deepEqual(text.graph.views.find(v=>v.name==="sum").dependencies,["view.left","view.right"]);
  assert.equal(text.state.modelHash,compileNativeApplicationModel({...raw,views:[]}).state.modelHash);
  assert.ok(Object.isFrozen(text.graph.views[0].dependencies));
  assert.throws(()=>createNativeProjection(structuredClone(text.graph),initial),/compiler-owned/);
  const edit=structuredClone(raw);edit.views[0].expression={op:"literal",value:0};
  assert.notDeepEqual(compileNativeApplicationModel(edit).graph,text.graph);
  assert.equal(compileNativeApplicationModel(edit).state.modelHash,text.state.modelHash);
});

test("the same native type checker rejects malformed references, wrong types and cycles",()=>{
  assert.throws(()=>compileNativeApplicationModel(source.replace("view final:int = view.sum * 2","view final:bool = view.sum * 2")),/view type differs/);
  assert.throws(()=>compileNativeApplicationModel(source.replace("view final:int = view.sum * 2","view final:int = view.missing * 2")),/unknown expression or variable/);
  assert.throws(()=>compileNativeApplicationModel(source.replace("view left:int = state.x + 1","view left:int = view.final + 1")),/cyclic view dependency/);
  assert.throws(()=>compileNativeApplicationModel(source.replace("view left:int = state.x + 1","view left:int = view.left + 1")),/cyclic view dependency/);
  const invalid=parsed();invalid.views.push(invalid.views[0]);assert.throws(()=>compileNativeApplicationModel(invalid),/duplicate view/);
  const wrong=parsed();wrong.views[0].expression={op:"var",name:"state.frozen"};assert.throws(()=>compileNativeApplicationModel(wrong),/expression type differs/);
  const forged=parsed();forged.views[0].expression={op:"var",name:"state.x",type:"bool"};assert.throws(()=>compileNativeApplicationModel(forged),/type annotation mismatch/);
});

test("incremental graph evaluates diamonds once and stops propagation at unchanged values",()=>{
  const {graph}=compileNativeApplicationModel(source),p=createNativeProjection(graph,initial);
  const before=p.snapshot();
  assert.deepEqual(before,{constant:"42",left:"3",positive:true,right:"4",unrelated:"15",stable:true,sum:"7",final:"14"});
  const preview=p.preview({x:"3"});
  assert.deepEqual(p.snapshot(),before);
  assert.deepEqual(preview,{state:{x:"3"},views:{left:"4",right:"6",sum:"10",final:"20"},evaluated:5,reused:3});
  assert.deepEqual(p.apply({x:3}),preview);
  assert.deepEqual(p.snapshot(),createNativeProjection(graph,{...initial,x:"3"}).snapshot());
  assert.deepEqual(p.apply({x:"3"}),{state:{},views:{},evaluated:0,reused:8});
  assert.deepEqual(p.apply({frozen:true}),{state:{frozen:true},views:{},evaluated:0,reused:8});
  const both=p.apply({x:"0",y:"7"});
  assert.equal(both.evaluated,7);assert.equal(both.reused,1);
  assert.equal(both.views.stable,false);assert.equal(both.views.final,"2");assert.equal(both.views.unrelated,"21");
  const stable=p.snapshot();
  assert.throws(()=>p.apply({x:1.1,y:"8"}),/invalid int/);
  assert.deepEqual(p.snapshot(),stable);
  assert.throws(()=>p.apply({missing:1}),/unknown state field/);
});

test("application delta matches exact committed revision across independent database connections",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-reactive-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"state.sqlite");
  const a=await createNativeApplication({model:source,storePath:file,initialState:initial,solver:"native"});
  const b=await createNativeApplication({model:source,storePath:file,solver:"native"});
  try{
    const start=a.snapshot();
    const preview=a.invoke("preview",at(a,start,"inc",{v:"1"},"full"));
    assert.equal(preview.viewChanges.final,"20");assert.deepEqual(a.snapshot(),start);
    const bDelta=b.invoke("apply",at(b,start,"inc_y",{v:"2"}));
    assert.deepEqual(bDelta.delta,{state:{y:"7"},views:{unrelated:"21"}});
    assert.equal(bDelta.projection.evaluated,1);
    // Client has the latest head from another connection; a's projection
    // has not yet observed that revision.
    const bHead=b.snapshot();
    const aDelta=a.invoke("apply",at(a,bHead,"inc",{v:"1"}));
    assert.equal(aDelta.baseRevision,bHead.revision);assert.equal(aDelta.baseStateHash,bHead.stateHash);
    assert.equal(aDelta.projection.resynchronized,true);assert.equal(aDelta.projection.catchUpEvaluated,1);
    assert.deepEqual(aDelta.delta,{state:{x:"3"},views:{left:"4",right:"6",sum:"10",final:"20"}});
    assert.equal(aDelta.projection.evaluated,5);
    const merged={state:{...bHead.state,...aDelta.delta.state},views:{...bHead.views,...aDelta.delta.views}};
    const latest=a.snapshot();
    assert.deepEqual(merged.state,latest.state);assert.deepEqual(merged.views,latest.views);
    assert.deepEqual(b.snapshot(),latest);
    const rejected=a.invoke("apply",at(a,latest,"inc",{v:"-1"}));
    assert.equal(rejected.status,"rejected");assert.deepEqual(a.snapshot(),latest);
    assert.throws(()=>a.invoke("apply",at(a,start,"inc",{v:1})),/Stale native runtime revision/);
    const noHash=at(a,latest,"inc",{v:1});delete noHash.expectedStateHash;
    assert.throws(()=>a.invoke("apply",noHash),/exact base state fingerprint/);
    assert.throws(()=>a.invoke("preview",at(a,latest,"inc",{v:1})),/Delta responses require/);
    assert.deepEqual(a.snapshot(),latest);
    const noChange=a.invoke("apply",at(a,latest,"inc",{v:0}));
    assert.deepEqual(noChange.delta,{state:{},views:{}});assert.equal(noChange.projection.evaluated,0);
    assert.equal(noChange.stateHash,latest.stateHash);assert.equal(noChange.revision,latest.revision+1);
  }finally{a.close();b.close();}
  // Changing a read-only view does not require a database migration.
  const changed=source.replace("view final:int = view.sum * 2","view final:int = view.sum * 3");
  const c=await createNativeApplication({model:changed,storePath:file,solver:"native"});
  try{
    assert.equal(c.snapshot().views.final,"30");
    assert.notEqual(c.contract.contractHash,a.contract.contractHash);
    assert.equal(c.contract.modelHash,a.contract.modelHash);
  }finally{c.close();}
});

test("HTTP exposes exact revision-bound reactive deltas and retains the full response path",async()=>{
  const app=await createNativeHttpServer({model:source,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
    const url="http://127.0.0.1:"+app.server.address().port;
    const get=async p=>(await fetch(url+p)).json();
    const send=async (mode,value)=>{const r=await fetch(url+"/api/"+mode,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(value)});return {status:r.status,body:await r.json()};};
    const contract=await get("/api/contract"),before=await get("/api/state");
    assert.equal(contract.contractHash,before.contractHash);
    const delta=await send("apply",at({contract},before,"inc",{v:1}));
    assert.equal(delta.status,200);
    assert.equal(Object.hasOwn(delta.body,"state"),false);
    assert.deepEqual(delta.body.delta.views,{left:"4",right:"6",sum:"10",final:"20"});
    const latest=await get("/api/state");
    assert.equal(latest.views.final,"20");
    const full=await send("apply",at({contract},latest,"inc_y",{v:1},"full"));
    assert.equal(full.status,200);assert.equal(full.body.views.unrelated,"18");
    const stale=await send("apply",at({contract},before,"inc",{v:1}));
    assert.equal(stale.status,409);
  }finally{await app.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {parseNativeStateSource} from "../src/native-language.mjs";
import {compileNativeApplicationModel,createNativeProjection} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";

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

const observedSource=[
  "state xs:ints; state select:bool; state y:int;",
  "view picked:int = state.select ? ints_get(state.xs,0,17) : ints_get(state.xs,5,17);",
  "view size:int = ints_len(state.xs);",
  "view twice:int = view.picked*2;",
  "view choice:int = state.select ? state.y : 0;",
  "view entire:ints = state.xs;",
  "view absent:int = ints_get(state.xs,4096,19);",
  "op edit(i:int,v:int) set xs=ints_set(before.xs,arg.i,arg.v);",
  "op select(v:bool) set select=arg.v;",
  "op change(v:int) set y=arg.v;"
].join("\n");

test("application views reuse exact point and length observations and refresh actual branches even when the output is unchanged",()=>{
  const {graph}=compileNativeApplicationModel(observedSource),xs=Array(2048).fill("7"),initial={xs,select:true,y:"3"},
    pool=createNativeResourcePool({maxBytes:64*1024}),p=createNativeProjection(graph,initial,{resources:pool});
  let state={...initial};
  const check=patch=>{
    state={...state,...patch};
    const result=p.apply(patch),reference=createNativeProjection(graph,state,{maxObservationBytes:0,resources:false});
    try{assert.deepEqual(p.snapshot(),reference.snapshot());}finally{reference.close();}
    return result;
  };
  try{
    assert.equal(p.observations().retainedViews,3);
    const changed=xs.slice();changed[100]="123";
    const unrelated=check({xs:changed});
    assert.equal(unrelated.evaluated,1); // only the full sequence view
    assert.equal(unrelated.observationReuses,3);
    assert.deepEqual(Object.keys(unrelated.views),["entire"]);
    const switched=check({select:false});
    assert.equal(switched.evaluated,2);
    assert.equal(switched.views.picked,undefined);
    const first=changed.slice();first[0]="31";
    assert.equal(check({xs:first}).evaluated,1); // first coordinate is no longer observed
    const fifth=first.slice();fifth[5]="55";
    const relevant=check({xs:fifth});
    assert.equal(relevant.evaluated,3);assert.equal(relevant.views.picked,"55");assert.equal(relevant.views.twice,"110");
    const preview=p.preview({select:true});
    assert.equal(preview.views.picked,"31");assert.equal(p.snapshot().picked,"55");
    const again=fifth.slice();again[0]="37";
    assert.equal(check({xs:again}).evaluated,1); // preview did not install speculative facts
    const scalar=check({y:"123"});
    assert.equal(scalar.evaluated,0);assert.equal(scalar.observationReuses,1);
    const grown=again.concat(Array(2048+1).fill("9"));
    const growth=check({xs:grown});
    assert.equal(growth.views.size,"4097");assert.equal(growth.views.absent,"9");
    assert.equal(growth.views.picked,undefined);
    pool.withBudget(0,()=>assert.equal(p.observations().retainedViews,0));
    const evicted=grown.slice();evicted[100]="-5";
    const cold=check({xs:evicted});
    assert.equal(cold.evaluated,4);assert.equal(cold.observationReuses,undefined);
    assert.ok(p.observations().estimatedBytes<=64*1024);
    const before=p.snapshot();
    assert.throws(()=>p.apply({xs:["bad"],y:"999"}),/invalid ints/);
    assert.deepEqual(p.snapshot(),before);
  }finally{p.close();}
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("sequence observation retention shares one resource budget across many reactive views",()=>{
  const source=["state xs:ints;",...Array.from({length:128},(_,i)=>"view v"+i+":int=ints_get(state.xs,"+i+",0);"),
    "op put(i:int,v:int) set xs=ints_set(before.xs,arg.i,arg.v);"].join("\n");
  const {graph}=compileNativeApplicationModel(source),initial={xs:Array.from({length:2048},(_,i)=>String(i))},
    pool=createNativeResourcePool({maxBytes:16*1024}),p=createNativeProjection(graph,initial,{resources:pool,maxObservationBytes:4096});
  try{
    assert.ok(p.observations().retainedViews<128);assert.ok(p.observations().evictions>0);
    assert.ok(p.observations().estimatedBytes<=4096);
    const xs=initial.xs.slice();xs[12]="-19";xs[200]="-31";
    p.apply({xs});
    const reference=createNativeProjection(graph,{xs},{resources:false,maxObservationBytes:0});
    try{assert.deepEqual(p.snapshot(),reference.snapshot());}finally{reference.close();}
    assert.ok(pool.stats().estimatedBytes<=4096);
  }finally{p.close();}
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("observed state dependencies remain exact after independent application commits, previews and sparse responses",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-observed-state-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,"state.sqlite"),pool=createNativeResourcePool({maxBytes:256*1024}),
    initial={xs:Array(2048).fill("7"),select:true,y:"3"};
  const a=await createNativeApplication({model:observedSource,storePath:file,initialState:initial,solver:"native",resources:pool});
  let b;
  try{
    b=await createNativeApplication({model:observedSource,storePath:file,solver:"native",resources:pool});
    const head=a.snapshot(),preview=a.invoke("preview",at(a,head,"edit",{i:"100",v:"3"},"full"));
    assert.equal(preview.projection.evaluated,1);assert.equal(preview.projection.observationReuses,3);
    assert.deepEqual(a.snapshot(),head);
    const committed=b.invoke("apply",at(b,head,"edit",{i:"100",v:"3"},"sequence-delta"));
    assert.equal(committed.projection.evaluated,1);
    assert.equal(committed.projection.observationReuses,3);
    assert.ok(committed.delta.sequences.state.xs);assert.ok(committed.delta.sequences.views.entire);
    assert.equal(committed.delta.views.picked,undefined);
    const newHead=b.snapshot(),changed=a.invoke("apply",at(a,newHead,"edit",{i:"0",v:"9"},"sequence-delta"));
    assert.equal(changed.projection.resynchronized,true);
    assert.equal(changed.projection.catchUpEvaluated,1);
    assert.equal(changed.projection.evaluated,3);assert.equal(changed.projection.observationReuses,2);
    assert.equal(changed.delta.views.picked,"9");assert.equal(changed.delta.views.twice,"18");
    assert.deepEqual(a.snapshot(),b.snapshot());
  }finally{b?.close();a.close();}
  assert.equal(pool.stats().kinds["projection-read-observations"],undefined);
});

test("random multi-field projection updates agree with a fresh exact graph under changing read footprints",()=>{
  const source="state a:ints; state b:ints; state index:int; state flag:bool; "+
    "view selected:ints=state.flag?state.a:state.b; "+
    "view first:int=ints_get(view.selected,state.index,13); "+
    "view mix:int=state.flag?ints_get(state.b,0,9):ints_get(state.a,1,8); "+
    "view shape:int=ints_len(view.selected)+view.first; "+
    "view final:int=view.shape+view.mix; "+
    "op toggle(v:bool) set flag=arg.v;";
  const {graph}=compileNativeApplicationModel(source),pool=createNativeResourcePool({maxBytes:32*1024});
  let state={a:["1","2","3"],b:["3","2","1"],index:"0",flag:true},seed=713;
  const random=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  const p=createNativeProjection(graph,state,{resources:pool,maxObservationBytes:8192});
  try{
    for(let i=0;i<120;i++){
      const patch={};
      if(random(3)!==0){
        const field=random(2)?"a":"b",xs=state[field].slice(),at=random(xs.length+1),remove=Math.min(random(3),xs.length-at);
        xs.splice(at,remove,...Array.from({length:random(3)},()=>String(random(11)-5)));
        patch[field]=xs;
      }
      if(random(3)===0)patch.flag=!state.flag;
      if(random(4)===0)patch.index=String(random(25)-5);
      if(random(5)===0)p.preview({flag:!state.flag,index:"99"});
      state={...state,...patch};p.apply(patch);
      const cold=createNativeProjection(graph,state,{resources:false,maxObservationBytes:0});
      try{assert.deepEqual(p.snapshot(),cold.snapshot());}finally{cold.close();}
      if(i%13===0)pool.withBudget(0,()=>assert.equal(p.observations().retainedViews,0));
    }
  }finally{p.close();}
  assert.equal(pool.stats().clients,0);
});

test("projection observes nested record fields and generic sequence positions rather than whole product values",()=>{
  const source=[
    "state account:record(balance:int,meta:record(label:text,enabled:bool),rows:seq(record(id:int,values:ints)));",
    "state index:int; state gate:bool;",
    "view balance:int=state.account.balance;",
    "view label:text=state.account.meta.label;",
    "view meta:record(enabled:bool,label:text)=state.account.meta;",
    "view count:int=seq_len(state.account.rows);",
    "view row:record(id:int,values:ints)=seq_get(state.account.rows,state.index,record(id:-1,values:ints()));",
    "view point:int=let r=seq_get(state.account.rows,state.index,record(id:-1,values:ints())) in ints_get(r.values,0,-7);",
    "view first:int=ints_get(view.row.values,0,-7);",
    "view choice:int=state.gate?view.point:state.account.balance;",
    "view box:record(meta:record(enabled:bool,label:text),gate:bool)=record(meta:state.account.meta,gate:state.gate);",
    "view equal:bool=state.account.meta==record(label:\"old\",enabled:true);",
    "op choose(i:int) set index=arg.i;"
  ].join("\n");
  const {graph}=compileNativeApplicationModel(source),n=2048,initial={
    account:{balance:"11",meta:{label:"old",enabled:true},
      rows:[{id:"1",values:Array(n).fill("3")},{id:"2",values:Array(n).fill("5")}]},
    index:"0",gate:true};
  let state=initial;
  const pool=createNativeResourcePool({maxBytes:128*1024}),p=createNativeProjection(graph,state,{resources:pool});
  function apply(patch){
    const before=p.snapshot(),preview=p.preview(patch);
    assert.deepEqual(p.snapshot(),before);
    const r=p.apply(patch);assert.deepEqual(r,preview);state={...state,...patch};
    const cold=createNativeProjection(graph,state,{resources:false,maxObservationBytes:0});
    try{assert.deepEqual(p.snapshot(),cold.snapshot());}finally{cold.close();}
    return r;
  }
  function account(patch){return apply({account:{...state.account,...patch}});}
  function row(i,patch){return account({rows:state.account.rows.map((v,j)=>j===i?{...v,...patch}:v)});}
  try{
    assert.equal(p.snapshot().point,"3");
    const meta=account({meta:{...state.account.meta,label:"new"}});
    assert.equal(meta.evaluated,4);assert.ok(meta.observationReuses>=4);
    assert.deepEqual(Object.keys(meta.views).sort(),["box","equal","label","meta"]);
    const unrelated=state.account.rows[1].values.slice();unrelated[0]="99";
    const other=row(1,{values:unrelated});
    assert.equal(other.evaluated,0);assert.deepEqual(other.views,{});
    const later=state.account.rows[0].values.slice();later[100]="81";
    const hidden=row(0,{values:later});
    assert.equal(hidden.evaluated,1);assert.deepEqual(Object.keys(hidden.views),["row"]);
    const observed=state.account.rows[0].values.slice();observed[0]="17";
    const changed=row(0,{values:observed});
    assert.equal(changed.views.point,"17");assert.equal(changed.views.first,"17");assert.equal(changed.views.choice,"17");
    apply({index:"9"});assert.equal(p.snapshot().point,"-7");
    const length=account({rows:[...state.account.rows,{id:"3",values:["8"]}]});
    assert.equal(length.evaluated,1);assert.deepEqual(length.views,{count:"3"});
    const grown=account({rows:[...state.account.rows,...Array.from({length:7},(_,i)=>({id:String(i+4),values:[String(i+20)]}))]});
    assert.equal(grown.views.point,"26");assert.equal(grown.views.first,"26");
    apply({gate:false});assert.equal(p.snapshot().choice,"11");
    const balance=account({balance:"13"});assert.equal(balance.evaluated,2);assert.equal(balance.views.choice,"13");
    assert.ok(p.observations().estimatedBytes<=128*1024);
  }finally{p.close();}
  assert.equal(pool.stats().clients,0);assert.equal(pool.stats().estimatedBytes,0);
});

test("random structural projection patches preserve exact selected paths, aliases, equality and absent positions",()=>{
  const source=[
    "state r:record(items:seq(record(n:int,values:ints)),flag:bool); state i:int;",
    "view selected:record(n:int,values:ints)=seq_get(state.r.items,state.i,record(n:-1,values:ints()));",
    "view cell:int=ints_get(view.selected.values,1,-3);",
    "view direct:int=let x=seq_get(state.r.items,state.i,record(n:-1,values:ints())) in ints_get(x.values,1,-3);",
    "view count:int=seq_len(state.r.items);",
    "view flag:bool=state.r.flag;",
    "view conditional:int=state.r.flag?view.selected.n:view.direct;",
    "view equal:bool=state.r.items==seq(record(n:int,values:ints));",
    "view boxed:record(v:record(n:int,values:ints))=record(v:view.selected);",
    "op choose(i:int) set i=arg.i;"
  ].join("\n"),{graph}=compileNativeApplicationModel(source);
  const pool=createNativeResourcePool({maxBytes:32768});
  let state={r:{items:[{n:"1",values:["2","3"]},{n:"4",values:["5"]}],flag:true},i:"0"},seed=73;
  const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  const p=createNativeProjection(graph,state,{resources:pool,maxObservationBytes:8192});
  try{
    for(let i=0;i<100;i++){
      const patch={},r=structuredClone(state.r);
      if(i%5===0)patch.i=String(rand(12)-3);
      if(i%3===0)r.flag=!r.flag;
      if(i%4===0&&r.items.length){
        const x=r.items[rand(r.items.length)];
        if(i%8===0)x.n=String(rand(31)-15);
        else x.values.splice(rand(x.values.length+1),rand(3),String(rand(19)-9));
      }else{
        const at=rand(r.items.length+1),remove=rand(Math.min(2,r.items.length-at)+1);
        r.items.splice(at,remove,...Array.from({length:rand(3)},()=>({n:String(rand(21)-10),values:Array.from({length:rand(5)},()=>String(rand(17)-8))})));
      }
      patch.r=r;
      if(i%9===0)p.preview({r:{items:[],flag:!r.flag},i:"99"});
      p.apply(patch);state={...state,...patch};
      const cold=createNativeProjection(graph,state,{resources:false,maxObservationBytes:0});
      try{assert.deepEqual(p.snapshot(),cold.snapshot());}finally{cold.close();}
      if(i%11===0)pool.withBudget(0,()=>assert.equal(p.observations().retainedViews,0));
    }
  }finally{p.close();}
  assert.equal(pool.stats().clients,0);
});

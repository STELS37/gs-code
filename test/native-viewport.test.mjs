import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createNativeViewportIndex,planNativeScrollSegment,createNativeDemandProjection} from "../src/native-viewport.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeLocalAppSession} from "../src/native-app-session.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
import {expectedNativeVisual,assessNativeVisualObservation} from "../src/native-visual-review.mjs";
import {createNativeTerminalSession} from "../src/native-app-terminal.mjs";
const model=readFileSync(new URL("../examples/native-keyed-app.gs",import.meta.url),"utf8")
  .replace("view.entities gap 12;","view.entities gap 12 viewport 480 estimate 220;");
const template=compileNativeApplicationModel(model).presentation.children.find(n=>n.kind==="repeat");
const init=keys=>({keys,chosen:"0",total:"0",available:true});
test("sparse measured prefix sums, exact search and anchor survive reorder",()=>{
  const idx=createNativeViewportIndex({estimate:10,gap:3,measurements:500});
  let keys=Array.from({length:77},(_,i)=>String(i)),heights=new Map(),seed=41;
  const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  idx.replace(keys);
  for(let step=0;step<180;step++){
    if(step%9===0){
      const before=idx.anchor(22),key=keys.splice(rand(keys.length),1)[0];
      keys.splice(rand(keys.length+1),0,key);
      idx.replace(keys);
      assert.equal(idx.anchor(idx.anchored(before)).key,before.key);
    }
    const key=keys[rand(keys.length)],height=1+rand(80);heights.set(key,height);idx.measure(key,height);
    const prefix=[0];for(const key of keys)prefix.push(prefix.at(-1)+(heights.get(key)??10)+3);
    assert.equal(idx.total(),prefix.at(-1)-3);
    for(let i=0;i<=keys.length;i++)assert.equal(idx.offset(i),prefix[i]);
    for(let j=0;j<10;j++){
      const y=rand(idx.total()),expected=prefix.findIndex(p=>p>y)-1;
      assert.equal(idx.locate(y),expected);
    }
  }
});
test("million logical items never materialize preceding occurrences",()=>{
  const p=createNativeDemandProjection(template);
  const keys=Array.from({length:1000000},(_,i)=>String(i));p.replace(keys);
  assert.equal(p.instances().length,0);assert.equal(p.index.count(),1000000);
  p.demand(999990,1000000);assert.equal(p.instances().length,10);
  const retained=p.get("999999");
  p.demand(999995,1000000);assert.equal(p.get("999999"),retained);
  p.demand(0,7);assert.equal(p.get("999999"),undefined);
  p.demand(999990,1000000);assert.notEqual(p.get("999999"),retained);
  assert.equal(p.index.stats().measured,0);
});
test("segmented scroll preserves exact logical position through edge rebases and far seeks",()=>{
  const total=300000000,extent=480;
  for(const top of [0,785000,1040000,40000000,299999520,3,200000000]){
    const p=planNativeScrollSegment({total,extent,top,origin:0});
    assert.equal(p.origin+p.scrollTop,top);assert.ok(p.height<=1048576);
    assert.ok(p.scrollTop>=0&&p.scrollTop+extent<=p.height);
    const again=planNativeScrollSegment({total,extent,top,origin:p.origin});
    assert.deepEqual(again,p);
  }
  const i=createNativeViewportIndex({estimate:20,gap:2,measurements:2});i.replace(["1","2","3","4"]);
  i.measure("1",30);i.measure("2",50);i.measure("3",70);
  assert.equal(i.stats().measured,2);assert.equal(i.offset(1),22);
  i.clearMeasurements();assert.equal(i.total(),86);assert.equal(i.stats().corrections,0);
});
test("local demand window is bounded and global updates reach only mounted instances",async()=>{
  const keys=Array.from({length:50000},(_,i)=>String(i));
  const app=await createNativeApplication({model,storePath:":memory:",initialState:init(keys),solver:"native"});
  try{
    const session=createNativeLocalAppSession(app);
    const initial=session.describe();
    assert.equal(initial.collections[0].window.count,keys.length);
    assert.equal(initial.collections[0].instances.length,3);
    assert.ok(!initial.slots.some(s=>s.slot==="items"));
    assert.ok(JSON.stringify(initial).length<50000);
    const change=session.demandWindow("entities",49997);
    assert.deepEqual(change.keys,["49997","49998","49999"]);
    assert.equal(change.added.length,3);assert.equal(change.removed.length,3);
    assert.equal(session.actionVisible("choose:0"),false);
    const r=session.invoke("apply","choose:49999",{amount:"17"});
    assert.equal(app.snapshot().state.chosen,"49999");
    assert.deepEqual(r.updates.filter(u=>u.id.startsWith("total_copy:")).map(u=>u.id),["total_copy:49997","total_copy:49998","total_copy:49999"]);
    const newKeys=["49999","49998","49997","88"];
    const edit=session.invoke("apply","edit_keys",{next:newKeys,total:"0"});
    assert.equal(edit.collections[0].window.count,4);
    assert.ok(!edit.updates.some(u=>u.slot==="items"));
    const terminal=createNativeTerminalSession(app);
    assert.match(terminal.window("entities",1),/\[2–4 \/ 4;/);
  }finally{app.close();}
});
test("native renderer requests a bounded range without mutating revision or sending full membership",async()=>{
  const keys=Array.from({length:10000},(_,i)=>String(i));
  const app=await createNativeApplication({model,storePath:":memory:",initialState:init(keys),solver:"native"});
  try{
    const p=createNativeRendererProtocol(app,{adaptive:true});
    const initial=p.initialize();
    assert.equal(initial.raster.length,3);assert.ok(JSON.stringify(initial).length<50000);
    const next=p.receive({type:"collection-window",id:1,revision:0,collection:"entities",start:9997});
    assert.equal(next.status,"window");assert.equal(next.revision,0);
    assert.deepEqual(next.collections[0].keys,["9997","9998","9999"]);
    assert.equal(next.raster.length,3);
    assert.ok(JSON.stringify(next).length<50000);
    assert.equal(p.receive({type:"invoke",id:2,revision:0,mode:"apply",action:"choose:0",arguments:{amount:"1"}}).status,"invalid");
    assert.equal(p.receive({type:"invoke",id:3,revision:0,mode:"apply",action:"choose:9999",arguments:{amount:"1"}}).status,"applied");
  }finally{app.close();}
});

test("visual review verifies the demanded keys from the typed snapshot without expanding the full collection",async()=>{
  const app=await createNativeApplication({model,storePath:":memory:",initialState:init(Array.from({length:10000},(_,i)=>String(i))),solver:"native"});
  try{
    const snapshot=app.snapshot(),window={id:"entities",count:10000,start:9997,end:10000,keys:["9997","9998","9999"]};
    const expected=expectedNativeVisual(app.contract,snapshot,{windows:[window]});
    assert.equal(expected.filter(n=>n.templateId==="choose").length,3);
    assert.ok(expected.find(n=>n.id==="choose:9999"));
    assert.ok(!expected.find(n=>n.id==="choose:0"));
    assert.throws(()=>expectedNativeVisual(app.contract,snapshot,{windows:[{...window,keys:["0","1","2"]}]}),/membership mismatch/);
    assert.throws(()=>expectedNativeVisual(app.contract,snapshot),/viewport demand/);
    const missing=assessNativeVisualObservation(expected,{stable:true,documentWidth:640,viewport:{width:640},nodes:[]},{compositionId:"card"});
    assert.ok(missing.findings.some(f=>f.code==="missing-occurrence"&&f.id==="choose:9999"));
  }finally{app.close();}
});

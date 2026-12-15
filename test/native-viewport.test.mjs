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

test("resident membership shares exact leaf facts and preserves first occurrences across sparse revisions",async()=>{
  const {createNativeResidentMembership}=await import("../src/native-chunk-membership.mjs");
  const {persistentNativeSequence,nativeSequenceSplices}=await import("../src/native-persistent-sequence.mjs");
  const n=32768,resident=createNativeResidentMembership(),flat=Array.from({length:n},(_,i)=>BigInt(i));
  const sorted=persistentNativeSequence(flat);
  assert.equal(resident.order(sorted),"ascending");
  const changed=nativeSequenceSplices(sorted,[{at:12001,remove:1,insert:[3n]}]);
  assert.equal(resident.order(changed),"unordered");
  let index=resident.indexed(changed);
  assert.equal(index.keys.length,n-1);assert.equal(index.positions.get("3"),3);
  assert.equal(index.positions.get("12002"),12001);
  const before=index.metrics();
  const next=nativeSequenceSplices(changed,[{at:3,remove:1,insert:[12001n]},{at:17003,remove:1,insert:[99999999999999999999n]}]);
  assert.equal(resident.order(next),"unordered");
  const actual=resident.indexed(next,index),after=actual.metrics();
  assert.equal(actual,index);
  assert.ok(after.loadedCells-before.loadedCells<=256,JSON.stringify(after));
  assert.ok(after.affectedKeys-before.affectedKeys<=512);
  const expected=Array.from(new Set(Array.from(next,String)));
  assert.equal(actual.keys.length,expected.length);
  for(const [start,end] of [[0,15],[11990,12012],[17000,17007],[expected.length-10,expected.length]]){
    assert.deepEqual(actual.keys.slice(start,end),expected.slice(start,end));
    for(let i=start;i<end;i++)assert.equal(actual.positions.get(expected[i]),i);
  }
  assert.equal(actual.positions.get("17003"),undefined);
  assert.equal(resident.order(nativeSequenceSplices(sorted,[{at:n-1,remove:1,insert:[99999999999999999999n]}])),"ascending");
});

test("cold native renderer uses pinned bounded windows, not full snapshots, across seeks and mutations",async t=>{
  const {mkdtempSync,rmSync}=await import("node:fs"),{tmpdir}=await import("node:os"),{join}=await import("node:path");
  const dir=mkdtempSync(join(tmpdir(),"gs-local-cold-viewport-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const n=65536,options={model,storePath:dir,solver:"native",stateBackend:"tree"};
  const initial=await createNativeApplication({...options,initialState:init(Array.from({length:n},(_,i)=>String(i)))});
  initial.close();
  const app=await createNativeApplication(options);
  let queries=0,bytes=0,maxReply=0,snapshots=0;
  const measure=result=>{const size=Buffer.byteLength(JSON.stringify(result));bytes+=size;maxReply=Math.max(maxReply,size);return result;};
  const facade={...app,demand:request=>{queries++;return measure(app.demand(request));},
    snapshot(){snapshots++;throw new Error("Unexpected full renderer snapshot");},
    invoke:(mode,request)=>measure(app.invoke(mode,request))};
  try{
    const session=createNativeLocalAppSession(facade);
    const initialMetrics=app.storageMetrics();
    assert.equal(session.collectionWindow("entities").count,n);
    assert.equal(session.collectionInstances("entities").length,3);
    assert.ok(initialMetrics.decodedCells<n/8,JSON.stringify(initialMetrics));
    const first=session.collectionInstances("entities")[0];
    const seek=session.demandWindow("entities",n-3);
    assert.deepEqual(seek.keys,[String(n-3),String(n-2),String(n-1)]);
    assert.equal(session.actionVisible(first.children.find(c=>c.id.startsWith("choose:"))?.id??"choose:0"),false);
    assert.equal(session.value("state.keys",[n-1]),String(n-1));
    assert.equal(session.value("state.keys",[n]),undefined);
    const selected=session.invoke("apply","choose:"+(n-1),{amount:"17"});
    assert.equal(selected.result.status,"applied");
    assert.equal(selected.result.snapshot.state.keys,undefined);
    assert.deepEqual(selected.updates.filter(u=>u.id.startsWith("total_copy:")).map(u=>u.value),["17","17","17"]);
    assert.equal(selected.collections.length,0);
    const before=app.storageMetrics();
    assert.ok(before.decodedCells<n/4,JSON.stringify(before));
    const last=session.collectionInstances("entities").at(-1);
    const changed=session.invoke("apply","edit_keys",{next:[String(n-1),String(n-3),"44",String(n-1)],total:"2"});
    assert.equal(changed.collections[0].window.count,3);
    assert.deepEqual(changed.collections[0].keys,[String(n-1),String(n-3),"44"]);
    assert.equal(session.collectionInstances("entities")[0],last);
    assert.equal(session.actionVisible("choose:"+(n-2)),false);
    assert.equal(session.value("state.keys",[3]),String(n-1));
    // A concurrent revision cannot be mixed with a pinned window request.
    app.invoke("apply",{...baseFor(changed.result),operation:"replace",arguments:{next:["8","9","10","11"],total:"0"}});
    assert.throws(()=>session.demandWindow("entities",0),/Stale native application demand/);
    const refreshed=session.refresh();
    assert.deepEqual(refreshed.collections[0].keys,["8","9","10"]);
    assert.equal(snapshots,0);assert.ok(maxReply<6000,JSON.stringify({queries,bytes,maxReply}));
    t.diagnostic(JSON.stringify({elements:n,initialDecoded:initialMetrics.decodedCells,beforeMutationDecoded:before.decodedCells,queries,totalReplyBytes:bytes,maxReplyBytes:maxReply,fullSnapshots:snapshots}));
  }finally{app.close();}
  function baseFor(result){return {contractHash:result.contractHash,expectedRevision:result.revision,expectedStateHash:result.stateHash};}
});

test("full browser replicas expose bounded windows without materializing complete membership",async()=>{
  const {createNativeAppReplica}=await import("../src/native-app-client.mjs");
  const n=32768,values=Array.from({length:n},(_,i)=>String(i)),app=await createNativeApplication({
    model,storePath:":memory:",initialState:init(values),solver:"native"
  });
  try{
    let mounted=[];
    const replica=createNativeAppReplica(app.contract,app.snapshot(),{windowedCollections:true,demand:()=>mounted});
    const w=replica.collectionWindow({id:"entities",start:n-4,count:4,track:["0","99"]});
    assert.deepEqual(w.keys,values.slice(-4));assert.deepEqual(w.locations,[["0",0],["99",99]]);
    mounted=w.keys;
    const next=values.slice();next[0]=values.at(-1);next[n-1]="9007199254740993123456789";
    const result=app.invoke("apply",replica.request("replace",{next,total:"7"},"apply"));
    const updates=replica.applyDelta(result);
    assert.deepEqual(updates.filter(u=>u.slot==="items"),[{id:"entities",slot:"items",windowed:true}]);
    assert.ok(updates.filter(u=>u.id.startsWith("total_copy:")).length<=mounted.length);
    assert.equal(replica.storageMetrics().materializedCells,0);
    const actual=replica.collectionWindow({id:"entities",start:n-4,count:4,track:["0",values.at(-1),next.at(-1)]});
    assert.deepEqual(actual.keys,next.slice(-4));assert.deepEqual(actual.locations,[["0",null],[values.at(-1),0],[next.at(-1),n-1]]);
    assert.equal(replica.storageMetrics().materializedCells,0);
  }finally{app.close();}
});

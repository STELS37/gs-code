import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeAppReplica} from "../src/native-app-client.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";
import {createNativeViewportIndex,createNativeDemandProjection,validateNativeCollectionWindow} from "../src/native-viewport.mjs";
import {compileNativeApplicationModel,createNativeProjection} from "../src/native-projection.mjs";
const model=[
  "state keys:ints; state total:int; state chosen:int;",
  "view entities:ints = state.keys;",
  "view count:int = ints_len(view.entities);",
  "op select(key:int,n:int) set total = before.total + arg.n set chosen = arg.key;",
  "op replace(next:ints) set keys = arg.next;",
  "op append(key:int) set keys = ints_concat(before.keys,ints(arg.key));",
  'screen "Demand";',
  'value total "Total" state.total;',
  'value count "Count" view.count;',
  'repeat entities "Entities" view.entities viewport 480 estimate 128;',
  '  value item "Key" item.key;',
  '  value total_copy "Shared" state.total;',
  '  action select "Select" select bind key item.key;',
  "end;","end;"
].join("\n");
const huge="9007199254740993123456789",keys=Array.from({length:100000},(_,i)=>String(i));
const initial={keys:[...keys,"12",huge],total:"0",chosen:"0"};
const base=s=>({contractHash:s.contractHash,expectedRevision:s.revision,expectedStateHash:s.stateHash});
test("sparse presentation and raw sequence demand preserve distinct ordinal semantics",async()=>{
  const app=await createNativeApplication({model,storePath:":memory:",initialState:initial,solver:"native"});
  try{
    const contractHash=app.contract.contractHash;
    const sparse=app.demand({contractHash,presentation:true,windows:[{id:"entities",start:99998,count:8,track:["12",huge,"-1"]}],
      ranges:[{binding:"state.keys",start:99998,count:4},{binding:"view.entities",start:100000,count:2}]});
    assert.deepEqual(sparse.state,{total:"0"});
    assert.deepEqual(sparse.views,{count:"100002"});
    assert.deepEqual(sparse.windows[0],{id:"entities",length:100001,start:99998,keys:["99998","99999",huge],
      locations:[["12",12],[huge,100000],["-1",null]]});
    assert.deepEqual(sparse.ranges[0].values,["99998","99999","12",huge]);
    assert.deepEqual(sparse.ranges[1].values,["12",huge]);
    assert.ok(JSON.stringify(sparse).length<2000);
    const replica=createNativeAppReplica(app.contract,sparse,{presentationDemand:true,demand:()=>[huge]});
    assert.equal(replica.value("state.keys"),undefined);
    assert.equal(replica.value("view.entities"),undefined);
    const invalidRequest={...base(sparse),operation:"replace",arguments:{next:[]},response:"presentation",
      windows:[{id:"entities",start:0,count:0}]};
    assert.throws(()=>app.invoke("apply",invalidRequest),/Invalid collection window/);
    assert.equal(app.snapshot().revision,0);
    for(const value of [{windows:null},{ranges:null},{ranges:[{binding:"state.total",start:0,count:1}]},
      {ranges:[{binding:"state.keys",start:100002,count:1}]},{expectedRevision:0},
      {windows:[{id:"missing",start:0,count:1}]}])
      assert.throws(()=>app.demand({contractHash,...value}));
    const preview=app.invoke("preview",{...base(sparse),operation:"append",arguments:{key:"-5"},response:"presentation"});
    assert.equal(preview.status,"ok");assert.deepEqual(preview.changed,[{field:"keys",beforeLength:100002,afterLength:100003}]);
    assert.equal(preview.viewChanges.count,"100003");assert.ok(!Object.hasOwn(preview.viewChanges,"entities"));
    assert.equal(app.snapshot().revision,0);
    const applied=app.invoke("apply",{...base(sparse),operation:"select",arguments:{key:huge,n:"7"},response:"presentation",
      windows:[{id:"entities",start:99998,count:8,track:[huge]}]});
    assert.equal(applied.snapshot.revision,1);assert.equal(applied.snapshot.state.total,"7");
    assert.ok(JSON.stringify(applied).length<2000);
    const updates=replica.replace(applied.snapshot);
    assert.deepEqual(updates.filter(u=>u.id.startsWith("total_copy:")).map(u=>[u.id,u.value]),[["total_copy:"+huge,"7"]]);
    assert.throws(()=>app.demand({...base(sparse),ranges:[{binding:"state.keys",start:0,count:1}]}),/Stale/);
    const next=app.invoke("apply",{...base(applied.snapshot),operation:"replace",arguments:{next:[huge,"1","1","2"]},response:"presentation",
      windows:[{id:"entities",start:99998,count:8,anchor:{key:huge,offset:2},track:["99998",huge]}]});
    assert.deepEqual(next.snapshot.windows[0],{id:"entities",length:3,start:0,keys:[huge,"1","2"],locations:[["99998",null],[huge,0]]});
  }finally{app.close();}
});
test("sparse reads are pinned across independent application handles and HTTP status is explicit",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-demand-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const server=await createNativeHttpServer({model,storePath:dir,initialState:initial,solver:"native"});
  const other=await createNativeApplication({model,storePath:dir,solver:"native"});
  try{
    await new Promise((resolve,reject)=>{server.server.once("error",reject);server.server.listen(0,"127.0.0.1",resolve);});
    const origin="http://127.0.0.1:"+server.server.address().port;
    const post=async body=>{
      const response=await fetch(origin+"/api/demand",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
      return {status:response.status,body:await response.json()};
    };
    const first=await post({contractHash:server.contract.contractHash,presentation:true});
    assert.equal(first.status,200);assert.equal(first.body.revision,0);
    assert.ok(!Object.hasOwn(first.body.state,"keys"));
    assert.ok(first.body.windows[0].keys.length<100);
    other.invoke("apply",{...base(first.body),operation:"replace",arguments:{next:[huge,"2"]}});
    const stale=await post({...base(first.body),ranges:[{binding:"view.entities",start:0,count:1}]});
    assert.equal(stale.status,409);assert.equal(stale.body.code,"stale-state");
    const current=await post({contractHash:server.contract.contractHash,presentation:true,
      ranges:[{binding:"state.keys",start:0,count:2}]});
    assert.equal(current.status,200);assert.equal(current.body.revision,1);
    assert.deepEqual(current.body.ranges[0].values,[huge,"2"]);
    assert.equal((await post({contractHash:server.contract.contractHash,windows:null})).status,400);
    assert.equal((await fetch(origin+"/api/demand")).status,405);
    t.diagnostic(JSON.stringify({logicalKeys:initial.keys.length,sparseInitialBytes:Buffer.byteLength(JSON.stringify(first.body)),
      fullSequenceCells:initial.keys.length*2}));
  }finally{other.close();await server.close();}
});
test("sparse viewport geometry retains measured corrections, rejects inconsistent windows and does not mount absent keys",()=>{
  const idx=createNativeViewportIndex({estimate:128,gap:4,sparse:true});
  idx.replaceWindow({id:"items",length:1000000,start:0,keys:["0","1","2"],locations:[]},{reset:true});
  assert.equal(idx.total(),132000000-4);assert.equal(idx.stats().residentKeys,3);
  idx.measure("0",300);assert.equal(idx.offset(10),1492);
  idx.replaceWindow({id:"items",length:1000000,start:999998,keys:["8","9"],locations:[]});
  assert.equal(idx.offset(10),1492);assert.equal(idx.stats().residentKeys,2);
  assert.equal(idx.indexOf("0"),0);assert.equal(idx.at(0),undefined);
  assert.throws(()=>idx.slice(0,1),/unavailable/);
  assert.throws(()=>idx.replaceWindow({id:"items",length:1000000,start:999998,keys:["8","10"],locations:[]}),/overlapping/);
  assert.throws(()=>validateNativeCollectionWindow({id:"items",length:2,start:0,keys:["1","1"],locations:[]}),/window key/);
  assert.throws(()=>validateNativeCollectionWindow({id:"items",length:2,start:0,keys:["1"],locations:[["2",0]]}),/tracked/);
  idx.replaceWindow({id:"items",length:2,start:0,keys:["8","9"],locations:[["0",null]]},{reset:true});
  assert.equal(idx.stats().measured,0);assert.equal(idx.offset(1),132);
  const template=compileNativeApplicationModel(model).presentation.children.find(n=>n.kind==="repeat");
  const p=createNativeDemandProjection(template,{sparse:true});
  p.replaceWindow({id:"entities",length:1000000,start:999998,keys:["8","9"],locations:[]},{reset:true});
  p.demand(999998,1000000);assert.equal(p.instances().length,2);
  assert.throws(()=>p.demand(0,1),/unavailable/);
  assert.deepEqual(p.keys(),["8","9"]);
});
test("projection can omit wire outputs without skipping semantic updates",()=>{
  const compiled=compileNativeApplicationModel(model),p=createNativeProjection(compiled.graph,initial);
  try{
    const patch={keys:["1","2","3"]},r=p.apply(patch,{output:false});
    assert.deepEqual(r.state,{});assert.deepEqual(r.views,{});
    assert.equal(p.typedValue("view.count"),3n);
    assert.deepEqual(p.snapshot(),{entities:patch.keys,count:"3"});
  }finally{p.close();}
});

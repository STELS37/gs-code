import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,statSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {compileNativeApplicationModel,createNativeProjection} from "../src/native-projection.mjs";
import {openNativeCheckpointQuery,queryNativeCheckpoint} from "../src/native-checkpoint-query.mjs";
import {lazyNativeSequence,nativeSequenceAt,nativeSequenceSet,nativeSequenceConcat,nativeSequenceSplice,nativeSequenceCommonEdge,nativeSequenceValues} from "../src/native-persistent-sequence.mjs";
const model=[
  "state keys:ints; state other:ints; state enabled:bool;",
  "view size:int = ints_len(state.keys);",
  "view chosen:int = ints_get(state.keys,99998,-1);",
  "view changed:ints = ints_set(state.keys,99998,77);",
  "view joined:ints = ints_concat(view.changed,ints(42));",
  "view selected:int = enabled_guard_PLACEHOLDER;",
  "op toggle(value:bool) set enabled = arg.value;"
].join("\n").replace("enabled_guard_PLACEHOLDER","state.enabled ? view.chosen : ints_get(state.other,0,0)");
const initial={keys:Array.from({length:100000},(_,i)=>String(i)),other:Array.from({length:100000},(_,i)=>String(-i)),enabled:true};
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-lazy-checkpoint-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const compiled=compileNativeApplicationModel(model),store=openNativeStateStore(dir,compiled.state,{backend:"native"});
  store.initialize(initial);
  const token=store.checkpoint().pageSnapshot;
  assert.ok(token);
  return {dir,compiled,store,token};
};
test("lazy immutable sequence admits only touched leaves, shares roots and supports native edits",()=>{
  const reads=[];
  const a=lazyNativeSequence(100000,(start,count)=>{reads.push([start,count]);return Array.from({length:count},(_,i)=>BigInt(start+i));});
  assert.equal(a.length,100000);assert.equal(reads.length,0);
  assert.equal(nativeSequenceAt(a,99998),99998n);assert.equal(reads.length,1);
  const changed=nativeSequenceSet(a,99998n,77n);
  assert.equal(nativeSequenceAt(changed,99998),77n);
  assert.equal(nativeSequenceAt(a,99998),99998n);
  assert.equal(nativeSequenceCommonEdge(a,changed),99998);
  assert.equal(nativeSequenceCommonEdge(a,changed,true),1);
  assert.ok(reads.length<10);
  const appended=nativeSequenceConcat(changed,[42n]);
  assert.deepEqual([...nativeSequenceValues(appended,99997,100001)],[99997n,77n,99999n,42n]);
  const spliced=nativeSequenceSplice(appended,99998,2,[-7n]);
  assert.deepEqual([...nativeSequenceValues(spliced,99997,100000)],[99997n,-7n,42n]);
  assert.ok(reads.length<25);
});
test("cold checkpoint executes actual GS expressions using only demanded pages and selected views",t=>{
  const {dir,compiled,store,token}=fixture(t);
  try{
    const file=path.join(dir,"checkpoints","0000000000000000.json");
    const full=statSync(file).size;
    const reader=openNativeCheckpointQuery({model,directory:dir,token,cachePages:2});
    try{
      const length=reader.query({bindings:["view.size"]});
      assert.deepEqual(length.bindings,{"view.size":"100000"});
      assert.equal(length.metrics.pages,0);
      assert.equal(length.metrics.evaluatedViews,1);assert.equal(length.metrics.admittedFields,1);
      const query=reader.query({bindings:["view.selected"],ranges:[
        {binding:"view.joined",start:99997,count:4},
        {binding:"state.keys",start:99995,count:5}]});
      assert.deepEqual(query.bindings,{"view.selected":"99998"});
      assert.deepEqual(query.ranges.map(r=>r.values),[["99997","77","99999","42"],["99995","99996","99997","99998","99999"]]);
      assert.equal(query.metrics.pages,1);assert.equal(query.metrics.decodedCells,672);
      assert.equal(query.metrics.admittedFields,1); // enabled; other branch not read
      assert.equal(query.metrics.cachedPages,1);
      const again=reader.query({bindings:["view.selected"],ranges:[{binding:"state.keys",start:99999,count:1}]});
      assert.equal(again.metrics.pages,0);assert.equal(again.metrics.evaluatedViews,0);
      assert.ok(again.metrics.cacheHits>0);
      const eager=createNativeProjection(compiled.graph,initial);
      try{
        const expected=eager.snapshot();
        assert.equal(query.bindings["view.selected"],expected.selected);
        assert.deepEqual(query.ranges[0].values,expected.joined.slice(-4));
      }finally{eager.close();}
      assert.equal(query.stateHash,token.stateHash);
      assert.ok(query.metrics.totalReadBytes<full/4);
      t.diagnostic(JSON.stringify({logicalCells:initial.keys.length+initial.other.length,checkpointBytes:full,
        selectiveBytes:query.metrics.totalReadBytes,decodedCells:query.metrics.decodedCells,
        lengthPages:length.metrics.pages,selectedPages:query.metrics.pages,selectedViews:query.metrics.evaluatedViews}));
      assert.throws(()=>reader.query({ranges:[{binding:"state.keys",start:100001,count:1}]}),/exceeds/);
      assert.throws(()=>reader.query({bindings:["view.size","view.size"]}),/duplicate/);
    }finally{reader.close();}
  }finally{store.close();}
});
test("checkpoint reader binds the opened generation across retirement and validates touched data",t=>{
  const {dir,store,token}=fixture(t);
  try{
    const reader=openNativeCheckpointQuery({model,directory:dir,token});
    try{
      store.apply({expectedRevision:0,operation:"toggle",arguments:{value:false}});
      const later=store.checkpoint().pageSnapshot;
      assert.equal(later.revision,1);
      assert.equal(reader.query({bindings:["view.selected"]}).bindings["view.selected"],"99998");
      assert.throws(()=>queryNativeCheckpoint({model,directory:dir,token,request:{bindings:["view.size"]}}),/ENOENT/);
      const next=queryNativeCheckpoint({model,directory:dir,token:later,request:{bindings:["view.selected"]}});
      assert.equal(next.bindings["view.selected"],"0");
      const file=path.join(dir,"checkpoints","0000000000000001.json"),bytes=readFileSync(file),bad=Buffer.from(bytes);
      bad[bad.length-5]^=0xff;writeFileSync(file,bad);
      try{
        const q=openNativeCheckpointQuery({model,directory:dir,token:later});
        try{
          assert.equal(q.query({bindings:["view.size"]}).metrics.pages,0);
          assert.throws(()=>q.query({ranges:[{binding:"state.other",start:99999,count:1}]}),/checksum|decompression/);
        }finally{q.close();}
      }finally{writeFileSync(file,bytes);}
    }finally{reader.close();}
    assert.throws(()=>reader.query({bindings:["view.size"]}),/closed/);
  }finally{store.close();}
});

test("HTTP startup from a verified checkpoint serves real sparse demand before resident execution",async t=>{
  const {createNativeHttpServer}=await import("../src/native-http.mjs");
  const {createNativeApplication}=await import("../src/native-application.mjs");
  const ui=model.replace("op toggle(value:bool)","view entities:ints = state.keys;\nview descending:ints = state.other;\nop toggle(value:bool)")+
    '\nscreen "Cold";\nvalue count "Count" view.size;\n'+
    'repeat list "Entities" view.entities viewport 480;\nvalue key "Key" item.key;\nend;\n'+
    'repeat other_list "Other" view.descending viewport 480;\nvalue other_key "Key" item.key;\nend;\nend;';
  const {dir,store,token}=fixture(t);
  const app=await createNativeHttpServer({model:ui,storePath:dir,startupCheckpoint:token,solver:"native"});
  const other=await createNativeApplication({model:ui,storePath:dir,solver:"native"});
  try{
    await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
    const origin="http://127.0.0.1:"+app.server.address().port,contractHash=app.contract.contractHash;
    const post=async(path,body)=>{
      const r=await fetch(origin+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
      return {status:r.status,body:await r.json()};
    };
    const base={contractHash,expectedRevision:0,expectedStateHash:token.stateHash};
    assert.equal(app.storageMetrics().mode,"checkpoint");
    assert.equal(app.storageMetrics().pages,0);
    const first=await post("/api/demand",{...base,presentation:true});
    assert.equal(first.status,200);
    assert.deepEqual(first.body.views,{size:"100000"});
    assert.equal(first.body.windows.length,2);
    assert.equal(first.body.windows[0].keys[0],"0");
    assert.deepEqual(first.body.windows[1].keys.slice(0,3),["0","-1","-2"]);
    assert.equal(app.storageMetrics().pages,2);
    const far=await post("/api/demand",{...base,windows:[
      {id:"list",start:99998,count:2,track:["99999","-1"]},
      {id:"other_list",start:99998,count:2,track:["-99999","1"]}],
      ranges:[{binding:"view.joined",start:99998,count:3}]});
    assert.equal(far.status,200);
    assert.deepEqual(far.body.windows.map(w=>w.keys),[["99998","99999"],["-99998","-99999"]]);
    assert.deepEqual(far.body.windows.map(w=>w.locations),[[["99999",99999],["-1",null]],[["-99999",99999],["1",null]]]);
    assert.deepEqual(far.body.ranges[0].values,["77","99999","42"]);
    const metrics=app.storageMetrics();
    assert.equal(metrics.mode,"checkpoint");
    assert.equal(metrics.pages,4);
    assert.ok(metrics.decodedCells<4096);
    t.diagnostic(JSON.stringify({coldInitialPages:2,coldPagesAfterFarSeek:metrics.pages,decodedCells:metrics.decodedCells,
      totalLogicalCells:200000,initialResponseBytes:Buffer.byteLength(JSON.stringify(first.body))}));
    other.invoke("apply",{...base,operation:"toggle",arguments:{value:false}});
    const stale=await post("/api/demand",{...base,ranges:[{binding:"state.keys",start:0,count:1}]});
    assert.equal(stale.status,409);assert.equal(app.storageMetrics().mode,"resident");
    const fresh=await post("/api/demand",{contractHash,ranges:[{binding:"view.joined",start:99998,count:3}]});
    assert.equal(fresh.status,200);assert.equal(fresh.body.revision,1);
    assert.deepEqual(fresh.body.ranges[0].values,["77","99999","42"]);
  }finally{other.close();await app.close();store.close();}
});

test("unordered checkpoint membership uses exact first occurrences and first mutation returns to resident execution",async t=>{
  const {createNativeApplication}=await import("../src/native-application.mjs");
  const {dir,compiled,store}=fixture(t);
  try{
    // Materialize a different model with a normal non-monotonic collection
    // rather than incorrectly attaching an order assertion to duplicates.
    const source='state keys:ints; view count:int = ints_len(state.keys); view entities:ints = state.keys; op append(key:int) set keys = ints_concat(before.keys,ints(arg.key)); screen "Unordered"; value count "Count" view.count; repeat entities "Entities" view.entities viewport 480; value key "Key" item.key; end; end;';
    const local=path.join(dir,"unordered"),m=compileNativeApplicationModel(source);
    const keys=Array.from({length:4096},(_,i)=>String((i*17)%1024)),writer=openNativeStateStore(local,m.state,{backend:"native"});
    try{
      writer.initialize({keys});const token=writer.checkpoint().pageSnapshot;
      assert.ok(token);assert.equal(token.fields[0].order,undefined);
      const app=await createNativeApplication({model:source,storePath:local,startupCheckpoint:token,solver:"native"});
      try{
        const base={contractHash:app.contract.contractHash,expectedRevision:0,expectedStateHash:token.stateHash};
        const demand=app.demand({...base,presentation:true,windows:[{id:"entities",start:1000,count:4,track:["17","1024"]}]});
        assert.deepEqual(demand.windows[0],{id:"entities",length:1024,start:1000,keys:keys.slice(1000,1004),locations:[["17",1],["1024",null]]});
        assert.equal(app.storageMetrics().mode,"checkpoint");
        assert.equal(app.storageMetrics().pages,4);
        const applied=app.invoke("apply",{...base,operation:"append",arguments:{key:"1024"},response:"presentation"});
        assert.equal(applied.status,"applied");assert.equal(applied.revision,1);
        assert.equal(applied.snapshot.windows[0].length,1025);
        assert.equal(app.storageMetrics().mode,"resident");
        assert.equal(writer.snapshot().state.keys.at(-1),"1024");
        // A superseded but still existing checkpoint cannot become the
        // current startup state of a new application handle.
        const reopened=await createNativeApplication({model:source,storePath:local,startupCheckpoint:token,solver:"native"});
        try{
          assert.equal(reopened.storageMetrics().mode,"resident");
          assert.equal(reopened.snapshot().revision,1);
        }finally{reopened.close();}
      }finally{app.close();}
    }finally{writer.close();}
  }finally{store.close();}
});

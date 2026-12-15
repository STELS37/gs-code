import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {planNativeSequenceDelta,applyNativeSequenceDelta} from "../src/native-sequence-delta.mjs";
import {createNativeHttpServer} from "../src/native-http.mjs";
import {openNativeJournal} from "../src/native-journal.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeAppReplica} from "../src/native-app-client.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";
const large=Array.from({length:10000},(_,i)=>String(i));
const model=[
  "state keys:ints;",
  "state total:int;",
  "view entities:ints = state.keys;",
  "view count:int = ints_len(view.entities);",
  "op append(key:int) set keys = ints_concat(before.keys, ints(arg.key));",
  "op replace(next:ints,n:int) set keys = arg.next set total = arg.n;",
  'screen "Collections";',
  'value count "Count" view.count;',
  'repeat entities "Entities" view.entities viewport 480;',
  'value key "Key" item.key;',
  'value total_copy "Total" state.total;',
  "end;","end;"
].join("\n");
const huge="900719925474099312345678901234567890";
test("exact compact splice plans preserve duplicates, long integers, distant edits and full fallback",()=>{
  const middle=[...large];middle[17]=huge;middle[7001]="-99";
  const samples=[
    [...large,huge],large.slice(1),[...large.slice(0,44),huge,...large.slice(44)],
    middle,large.slice(0,3),[],[...large].reverse()
  ];
  for(const after of samples){
    const patch=planNativeSequenceDelta(large,after,{journal:true});
    assert.deepEqual(patch?applyNativeSequenceDelta(large,patch):after,after);
  }
  const p=planNativeSequenceDelta(large,middle);
  assert.equal(p.edits.length,2);
  assert.ok(JSON.stringify(p).length<160);
  assert.deepEqual(applyNativeSequenceDelta(large,p),middle);
  assert.equal(planNativeSequenceDelta(large,[...large]),null);
  assert.equal(planNativeSequenceDelta(["1"],["2"]),null);
  assert.deepEqual(planNativeSequenceDelta(large.map(BigInt),[...large.map(BigInt),BigInt(huge)]),planNativeSequenceDelta(large,[...large,huge]));
  let seed=27;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<350;i++){
    const a=Array.from({length:rand(250)},()=>String(rand(15)-7)),b=[...a];
    for(let j=0;j<1+rand(8);j++)b.splice(rand(b.length+1),rand(10),...Array.from({length:rand(8)},()=>String(rand(35))));
    for(const journal of [true,false]){
      const p=planNativeSequenceDelta(a,b,{journal});
      if(p){
        assert.deepEqual(applyNativeSequenceDelta(a,p),b);
        assert.ok(JSON.stringify(p).length+(journal?0:40)<JSON.stringify(b).length+(journal?JSON.stringify(a).length+7:0));
      }
    }
  }
});
test("malformed and noncanonical edits cannot mutate the base sequence",()=>{
  const a=Object.freeze(["1","2","3"]);
  for(const patch of [
    {length:2,edits:[[0,1,["7"]]]},{length:3,edits:[]},{length:3,edits:[[4,0,["7"]]]},
    {length:3,edits:[[1,3,[]]]},{length:3,edits:[[0,2,["7"]],[1,1,[]]]},
    {length:3,edits:[[0,1,["7"]],[1,1,["8"]]]},{length:3,edits:[[0,0,[]]]},
    {length:3,edits:[[0,1,["1"]]]},{length:3,edits:[[0,1,["01"]]]},
    {length:3,edits:[[0,1,[7]]]},{length:3,edits:[[0,1,["7"]]],extra:true}
  ])assert.throws(()=>applyNativeSequenceDelta(a,patch),/sequence delta/);
  assert.deepEqual(a,["1","2","3"]);
});
test("compact state and derived view updates apply atomically with mounted slot parity",async()=>{
  const app=await createNativeApplication({model,storePath:":memory:",initialState:{keys:large,total:"0"},solver:"native"});
  try{
    const before=app.snapshot(),replica=createNativeAppReplica(app.contract,before,{demand:()=>["1","2"]});
    const request=replica.request("append",{key:huge},"apply");
    assert.equal(request.response,"sequence-delta");
    const result=app.invoke("apply",request);
    assert.ok(result.delta.sequences.state.keys);
    assert.ok(result.delta.sequences.views.entities);
    assert.ok(!Object.hasOwn(result.delta.state,"keys"));
    assert.ok(JSON.stringify(result).length<2000);
    const bad=structuredClone(result);
    bad.delta.sequences.views.entities.length++;
    assert.throws(()=>replica.applyDelta(bad),/base length/);
    assert.equal(replica.revision(),0);assert.deepEqual(replica.value("state.keys"),large);
    const overlap=structuredClone(result);overlap.delta.state.keys=large;
    assert.throws(()=>replica.applyDelta(overlap),/invalid sequence delta target/);
    const updates=replica.applyDelta(result),after=app.snapshot();
    assert.deepEqual(replica.value("state.keys"),after.state.keys);
    assert.deepEqual(replica.value("view.entities"),after.views.entities);
    assert.ok(updates.some(u=>u.id==="entities"&&u.slot==="items"&&u.value.at(-1)===huge));
    assert.throws(()=>replica.applyDelta(result),/delta base mismatch/);
    const next=[...after.state.keys];next[1]="-7";next[5000]="-9";
    const changed=app.invoke("apply",replica.request("replace",{next,n:"5"},"apply"));
    const slots=replica.applyDelta(changed);
    assert.deepEqual(replica.value("view.entities"),next);
    assert.deepEqual(slots.filter(s=>s.id.startsWith("total_copy:")).map(s=>s.id),["total_copy:2"]);
    const legacy=app.invoke("apply",{...replica.request("append",{key:"42"},"apply"),response:"delta"});
    assert.ok(Array.isArray(legacy.delta.state.keys));assert.ok(!legacy.delta.sequences);
    replica.applyDelta(legacy);assert.deepEqual(replica.value("state.keys"),app.snapshot().state.keys);
    const small=app.invoke("apply",replica.request("replace",{next:[],n:"0"},"apply"));
    assert.deepEqual(small.delta.state.keys,[]);
    replica.applyDelta(small);assert.deepEqual(replica.value("view.entities"),[]);
  }finally{app.close();}
});
test("native journal stores compact append/replace/delete and replays across live readers and checkpoints",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-compact-sequence-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const stateModel=compileNativeApplicationModel(model).state;
  let a=openNativeStateStore(dir,stateModel,{backend:"native"}),b;
  try{
    a.initialize({keys:large,total:"0"});b=openNativeStateStore(dir,stateModel,{backend:"native"});
    const old=b.snapshot();
    const first=a.apply({expectedRevision:0,operation:"append",arguments:{key:huge}});
    const entry=JSON.parse(readFileSync(path.join(dir,"commits","0000000000000001.json"),"utf8"));
    assert.ok(entry.payload.changed[0].sequence);assert.ok(!Object.hasOwn(entry.payload.changed[0],"before"));
    const compactBytes=Buffer.byteLength(JSON.stringify(entry.payload.changed));
    const legacyBytes=Buffer.byteLength(JSON.stringify(first.changed));
    assert.ok(compactBytes<200);
    t.diagnostic(JSON.stringify({journalKeys:large.length,legacyChangeBytes:legacyBytes,compactChangeBytes:compactBytes,ratio:legacyBytes/compactBytes}));
    assert.deepEqual(b.snapshot().state,first.state);
    assert.throws(()=>b.apply({expectedRevision:old.revision,operation:"append",arguments:{key:"8"}}),/Stale/);
    const next=[...first.state.keys];next[7]="-4";next[9000]="-1";
    a.apply({expectedRevision:1,operation:"replace",arguments:{next,n:"3"}});
    assert.deepEqual(b.snapshot().state.keys,next);
    a.checkpoint();
    a.apply({expectedRevision:2,operation:"replace",arguments:{next:[],n:"0"}});
    const latest=a.snapshot();
    b.close();b=openNativeStateStore(dir,stateModel,{backend:"native"});
    assert.deepEqual(b.snapshot(),latest);
    const last=JSON.parse(readFileSync(path.join(dir,"commits","0000000000000003.json"),"utf8"));
    assert.ok(last.payload.changed.find(e=>e.field==="keys").sequence);
  }finally{a.close();b?.close();}
});

test("legacy full journal records remain readable before compact commits",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-sequence-legacy-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const stateModel=compileNativeApplicationModel(model).state,state={keys:["1","2","2"],total:"0"};
  const base={modelHash:stateModel.modelHash,revision:0,state,stateHash:hashObject([stateModel.modelHash,state])};
  const journal=openNativeJournal(dir,{kind:"runtime-state",identity:stateModel.modelHash,initial:base});
  const next={...state,keys:[...state.keys,...large]};
  const stateHash=hashObject([stateModel.modelHash,next]);
  journal.append(journal.genesis,{expectedRevision:0,beforeHash:base.stateHash,
    changed:[{field:"keys",before:state.keys,after:next.keys}],stateHash});
  const store=openNativeStateStore(dir,stateModel,{backend:"native"});
  try{
    assert.deepEqual(store.snapshot(),{modelHash:stateModel.modelHash,revision:1,state:next,stateHash});
    store.apply({expectedRevision:1,operation:"append",arguments:{key:huge}});
    const entry=JSON.parse(readFileSync(path.join(dir,"commits","0000000000000002.json"),"utf8"));
    assert.ok(entry.payload.changed[0].sequence);
  }finally{store.close();}
  const reopened=openNativeStateStore(dir,stateModel,{backend:"native"});
  try{assert.deepEqual(reopened.snapshot().state.keys,[...next.keys,huge]);}
  finally{reopened.close();}
});
test("real HTTP append transfers compact state and derived-view edits with identical snapshot",async t=>{
  const keys=Array.from({length:100000},(_,i)=>String(i)),initialState={keys,total:"0"};
  const a=await createNativeHttpServer({model,storePath:":memory:",initialState,solver:"native"});
  const b=await createNativeHttpServer({model,storePath:":memory:",initialState,solver:"native"});
  try{
    for(const app of [a,b])await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
    const url=app=>"http://127.0.0.1:"+app.server.address().port;
    const call=async(app,mode)=>{
      const before=await(await fetch(url(app)+"/api/state")).json();
      const response=await fetch(url(app)+"/api/apply",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({contractHash:before.contractHash,expectedRevision:before.revision,expectedStateHash:before.stateHash,
          operation:"append",arguments:{key:huge},response:mode})});
      assert.equal(response.status,200);
      const text=await response.text(),bytes=Buffer.byteLength(text);
      const replica=createNativeAppReplica(app.contract,before);replica.applyDelta(JSON.parse(text));
      const after=await(await fetch(url(app)+"/api/state")).json();
      assert.deepEqual(replica.value("view.entities"),after.views.entities);
      return {bytes,after,body:JSON.parse(text)};
    };
    const legacy=await call(a,"delta"),compact=await call(b,"sequence-delta");
    assert.deepEqual(compact.after,legacy.after);
    assert.ok(compact.bytes<2000);assert.ok(legacy.bytes>1000000);
    assert.ok(compact.body.delta.sequences.state.keys);
    assert.ok(compact.body.delta.sequences.views.entities);
    t.diagnostic(JSON.stringify({keys:keys.length,legacyBytes:legacy.bytes,compactBytes:compact.bytes,ratio:legacy.bytes/compact.bytes}));
  }finally{await a.close();await b.close();}
});

test("recursive typed sequence edits preserve canonical cells and skip unchanged persistent intervals",async()=>{
  const {nativeArguments}=await import("../src/native-language.mjs"),{encodeNativeValue,nativeCollectionStorage,persistentNativeSequenceValue}=await import("../src/native-values.mjs"),
    {nativeTypedStorageSet,lazyNativeTypedStorage}=await import("../src/native-persistent-sequence.mjs");
  const type="seq(record(id:int,labels:seq(text),ok:bool))",n=65536;
  let reads=0;
  const cell=i=>Object.freeze({id:BigInt(i),labels:persistentNativeSequenceValue("seq(text)",["001","a"]),ok:false});
  const before=persistentNativeSequenceValue(type,lazyNativeTypedStorage(n,(at,count)=>{
    reads+=count;return Array.from({length:count},(_,i)=>cell(at+i));
  }));
  let storage=nativeCollectionStorage(before);
  storage=nativeTypedStorageSet(storage,17n,Object.freeze({...cell(17),ok:true}));
  storage=nativeTypedStorageSet(storage,60001n,Object.freeze({...cell(60001),id:9007199254740993123456789n}));
  const after=persistentNativeSequenceValue(type,storage);
  const baseReads=reads,patch=planNativeSequenceDelta(before,after,{type});
  assert.equal(patch.edits.length,2);
  assert.deepEqual(patch.edits.map(e=>e.slice(0,2)),[[17,1],[60001,1]]);
  assert.ok(reads-baseReads<=2048,"decoded "+(reads-baseReads));
  const expected=Array.from({length:n},(_,i)=>({id:String(i),labels:["001","a"],ok:false}));
  const result=applyNativeSequenceDelta(expected,patch,type);
  assert.equal(result[1000],expected[1000]);
  assert.deepEqual(result[17],{id:"17",labels:["001","a"],ok:true});
  assert.deepEqual(result[60001],{id:"9007199254740993123456789",labels:["001","a"],ok:false});
  for(const invalid of [{id:"01",labels:["a"],ok:true},{id:"1",labels:[1],ok:true},{id:"1",labels:["a"],ok:1},{id:"1",labels:["a"],ok:true,extra:0}]){
    assert.throws(()=>applyNativeSequenceDelta(expected,{length:n,edits:[[17,1,[invalid]]]},type),/invalid inserted typed value/);
  }
  const cases="seq(choice(flag:bool,word:text))",a=[{tag:"flag",value:true},{tag:"word",value:"01"},...Array(200).fill({tag:"word",value:"x"})],b=a.slice();
  b[1]={tag:"word",value:"002"};
  const edit=planNativeSequenceDelta(a,b,{type:cases});
  assert.deepEqual(applyNativeSequenceDelta(a,edit,cases),b);
  assert.throws(()=>applyNativeSequenceDelta(a,{length:a.length,edits:[[0,1,[{tag:"absent",value:0}]]]},cases),/invalid inserted/);
  const fn={parameters:[{name:"xs",type}]};
  const admitted=nativeArguments(fn,{xs:expected.slice(0,128)},{persistentSequences:true}).get("xs");
  assert.deepEqual(encodeNativeValue(admitted),expected.slice(0,128));
});

test("typed application compact receipts reconstruct independent replica state and replay native journal",async t=>{
  const source=[
    "state rows:seq(record(id:int,tags:seq(text))); state stamp:int;",
    "view exposed:seq(record(id:int,tags:seq(text)))=state.rows;",
    "view count:int=seq_len(state.rows);",
    'op edit(i:int,id:int) set rows=seq_set(before.rows,arg.i,record(id:arg.id,tags:seq(text,"001","new"))) set stamp=before.stamp+1;',
    'screen "Typed"; value count "Count" view.count; end;'
  ].join("\n"),initial={rows:Array.from({length:2048},(_,i)=>({id:String(i),tags:["old","001"]})),stamp:"0"},
    root=mkdtempSync(path.join(tmpdir(),"gs-typed-delta-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const backend of ["native","tree"]){
    const dir=path.join(root,backend),options={model:source,storePath:dir,stateBackend:backend,solver:"native"};
    const app=await createNativeApplication({...options,initialState:initial});
    let expected;
    try{
      assert.equal(app.contract.transaction.sequenceDelta,true);
      const initialSnapshot=app.snapshot(),replica=createNativeAppReplica(app.contract,initialSnapshot);
      const request={...replica.identity(),operation:"edit",arguments:{i:1999,id:"9007199254740993123456789"},response:"sequence-delta"};
      const result=app.invoke("apply",request);
      assert.equal(result.status,"applied");
      assert.ok(result.delta.sequences.state.rows);assert.ok(result.delta.sequences.views.exposed);
      assert.ok(JSON.stringify(result).length<1800);
      const bad=structuredClone(result);bad.delta.sequences.views.exposed.edits[0][2][0].id="001";
      assert.throws(()=>replica.applyDelta(bad),/invalid inserted typed value/);
      assert.equal(replica.revision(),0);assert.equal(replica.value("state.stamp"),"0");
      const received=structuredClone(result);
      replica.applyDelta(received);
      expected=app.snapshot();
      assert.deepEqual(replica.value("state.rows"),expected.state.rows);
      assert.deepEqual(replica.value("view.exposed"),expected.views.exposed);
      assert.equal(replica.value("state.stamp"),"1");
      received.delta.sequences.state.rows.edits[0][2][0].tags[0]="mutated";
      assert.equal(replica.value("state.rows")[1999].tags[0],"001");
    }finally{app.close();}
    const restored=await createNativeApplication(options);
    try{assert.deepEqual(restored.snapshot(),expected);}finally{restored.close();}
  }
});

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

test("recursive value patches retain nested collection identity without reading unrelated lazy values",async t=>{
  const {planNativeValueDelta,applyNativeValueDelta,immutableNativeWire}=await import("../src/native-sequence-delta.mjs"),
    {lazyNativeSequence,nativeSequenceSet,nativeTypedStorageSet}=await import("../src/native-persistent-sequence.mjs"),
    {persistentNativeSequenceValue,nativeCollectionStorage,variant,encodeNativeValue}=await import("../src/native-values.mjs");
  const n=65536,choice="choice(empty:record(),ready:record(samples:ints,title:text))",
    rowType="record(id:int,selection:"+choice+")",sequence="seq("+rowType+")",
    type="record(rows:"+sequence+",stamp:int)";
  let decoded=0;
  const samples=lazyNativeSequence(n,(start,count)=>{
    decoded+=count;return Array.from({length:count},(_,i)=>BigInt(start+i));
  });
  const empty=variant(choice,"empty",Object.freeze({})),ready=variant(choice,"ready",Object.freeze({samples,title:"unchanged"})),
    rows=Array.from({length:4096},(_,i)=>Object.freeze({id:BigInt(i),selection:i===3999?ready:empty})),
    value=persistentNativeSequenceValue(sequence,rows),before=Object.freeze({rows:value,stamp:0n}),
    changedSamples=nativeSequenceSet(samples,30000n,9007199254740993123456789n),
    replacement=Object.freeze({id:3999n,selection:variant(choice,"ready",Object.freeze({samples:changedSamples,title:"unchanged"}))}),
    after=Object.freeze({rows:persistentNativeSequenceValue(sequence,nativeTypedStorageSet(nativeCollectionStorage(value),3999n,replacement)),stamp:1n});
  const reads=decoded,patch=planNativeValueDelta(before,after,{type,typed:true});
  assert.ok(patch,JSON.stringify(patch));
  assert.deepEqual(patch.fields.rows.items.edits,[[3999,{fields:{selection:{case:{tag:"ready",patch:{fields:{samples:{splice:{length:n,edits:[[30000,1,["9007199254740993123456789"]]]}}}}}}}}]]);
  assert.deepEqual(patch.fields.stamp,{value:"1"});
  assert.ok(JSON.stringify(patch).length<300);
  const planningDecoded=decoded-reads;
  assert.ok(planningDecoded<=2048,"decoded "+planningDecoded);
  const wire=immutableNativeWire({rows:rows.map((row,i)=>i===3999?{id:"3999",selection:{tag:"ready",value:{samples:Array.from({length:n},(_,j)=>String(j)),title:"unchanged"}}}:encodeNativeValue(row)),stamp:"0"});
  const next=applyNativeValueDelta(wire,patch,type);
  assert.equal(next.rows[2000],wire.rows[2000]);
  assert.equal(next.rows[3999].selection.value.samples[30000],"9007199254740993123456789");
  assert.equal(wire.rows[3999].selection.value.samples[30000],"30000");
  assert.equal(next.stamp,"1");
  assert.deepEqual(next,encodeNativeValue(after));
  const malformed=[
    {fields:{rows:{items:{length:4096,edits:[[3999,{value:wire.rows[3999]}]]}}}},
    {fields:{rows:{items:{length:4095,edits:[[3999,{fields:{id:{value:"9"}}}]]}}}},
    {fields:{rows:{items:{length:4096,edits:[[3999,{fields:{id:{value:"9"}}}],[3999,{fields:{id:{value:"8"}}}]]}}}},
    {fields:{rows:{items:{length:4096,edits:[[3999,{fields:{selection:{case:{tag:"empty",patch:{value:{}}}}}}]]}}}},
    {fields:{stamp:{value:"01"}}},{fields:{unknown:{value:"1"}}},
    {fields:{stamp:{value:"1"}},value:wire}
  ];
  for(const bad of malformed)assert.throws(()=>applyNativeValueDelta(wire,bad,type),/invalid value delta/);
  t.diagnostic(JSON.stringify({outerRows:4096,nestedIntegers:n,patchChars:JSON.stringify(patch).length,planningDecoded,fullChars:JSON.stringify(next).length}));
});

test("recursive patches preserve exact wire semantics across random nested edits and shape changes",async()=>{
  const {planNativeValueDelta,applyNativeValueDelta}=await import("../src/native-sequence-delta.mjs");
  const type="record(data:seq(choice(row:record(labels:seq(text),values:ints),scalar:int)),revision:int)",
    row=i=>({tag:"row",value:{labels:["000","text"+i],values:Array.from({length:80},(_,j)=>String(i*100+j))}});
  let previous={data:Array.from({length:30},(_,i)=>row(i)),revision:"0"},seed=771;
  const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=1;i<=100;i++){
    const next=structuredClone(previous),at=rand(next.data.length),mode=rand(5);
    if(mode===0)next.data.splice(at,0,row(i));
    else if(mode===1&&next.data.length>1)next.data.splice(at,1);
    else if(mode===2)next.data[at]={tag:"scalar",value:String(i)};
    else if(next.data[at].tag==="row"){
      if(mode===3)next.data[at].value.values.splice(rand(80),1,String(-i));
      else next.data[at].value.labels.push("new"+i);
    }else next.data[at]=row(i);
    next.revision=String(i);
    const patch=planNativeValueDelta(previous,next,{type});
    assert.deepEqual(patch?applyNativeValueDelta(previous,patch,type):next,next);
    assert.equal(planNativeValueDelta(next,structuredClone(next),{type}),null);
    previous=next;
  }
});

test("value-delta receipts and native journal replay agree for records with large nested sequences",async t=>{
  const source=[
    "state account:record(data:seq(record(id:int,values:ints)),label:text); state stamp:int;",
    "view exposed:record(data:seq(record(id:int,values:ints)),label:text)=state.account;",
    "view count:int=seq_len(state.account.data);",
    'op edit(i:int,j:int,v:int) set account=let row=seq_get(before.account.data,arg.i,record(id:-1,values:ints())) in record(data:seq_set(before.account.data,arg.i,record(id:row.id,values:ints_set(row.values,arg.j,arg.v))),label:before.account.label) set stamp=before.stamp+1;',
    'screen "Nested"; value count "Count" view.count; end;'
  ].join("\n"),initial={account:{data:Array.from({length:1024},(_,i)=>({id:String(i),values:i===1000?Array.from({length:8192},(_,j)=>String(j)):["0","1"]})),label:"same"},stamp:"0"},
    root=mkdtempSync(path.join(tmpdir(),"gs-recursive-delta-"));t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const backend of ["native","tree"]){
    const options={model:source,storePath:path.join(root,backend),stateBackend:backend,solver:"native"},app=await createNativeApplication({...options,initialState:initial});
    let expected;
    try{
      assert.equal(app.contract.transaction.valueDelta,true);
      const before=app.snapshot(),replica=createNativeAppReplica(app.contract,before),old=replica.value("state.account");
      const req=replica.request("edit",{i:1000,j:8000,v:"9007199254740993123456789"},"apply");
      assert.equal(req.response,"value-delta");
      const receipt=app.invoke("apply",req);
      assert.equal(receipt.status,"applied");
      assert.ok(receipt.delta.values.state.account);assert.ok(receipt.delta.values.views.exposed);
      assert.equal(Object.hasOwn(receipt.delta.state,"account"),false);
      assert.ok(JSON.stringify(receipt).length<1800);
      const bad=structuredClone(receipt);
      bad.delta.values.views.exposed.fields.data.items.length++;
      assert.throws(()=>replica.applyDelta(bad),/item base/);
      assert.equal(replica.revision(),0);assert.equal(replica.value("state.account"),old);
      assert.equal(replica.value("state.stamp"),"0");
      const overlap=structuredClone(receipt);overlap.delta.state.account=before.state.account;
      assert.throws(()=>replica.applyDelta(overlap),/invalid recursive delta target/);
      replica.applyDelta(structuredClone(receipt));expected=app.snapshot();
      assert.deepEqual(replica.value("state.account"),expected.state.account);
      assert.deepEqual(replica.value("view.exposed"),expected.views.exposed);
      assert.equal(replica.value("state.account").data[999],old.data[999]);
      const legacy=app.invoke("apply",{...replica.request("edit",{i:1000,j:8001,v:"-7"},"apply"),response:"delta"});
      assert.equal(legacy.delta.values,undefined);assert.ok(legacy.delta.state.account);
      replica.applyDelta(legacy);expected=app.snapshot();
      assert.deepEqual(replica.value("state.account"),expected.state.account);
      t.diagnostic(JSON.stringify({backend,recursiveBytes:Buffer.byteLength(JSON.stringify(receipt)),legacyBytes:Buffer.byteLength(JSON.stringify(legacy))}));
    }finally{app.close();}
    const restored=await createNativeApplication(options);
    try{assert.deepEqual(restored.snapshot(),expected);}finally{restored.close();}
  }
});

test("replica sparse nested changes allocate only touched GS blocks and materialize only demanded wire paths",()=>{
  const n=65536,rows=4096,type="record(rows:seq(record(id:int,values:ints)),stamp:int)",
    hash=i=>String(i).padStart(64,"0"),
    contract={contractHash:hash(7),modelHash:hash(8),fields:[{name:"account",type}],views:[],
      presentation:{children:[],bindings:[]},transaction:{valueDelta:true,sequenceDelta:true}},
    snapshot={contractHash:contract.contractHash,modelHash:contract.modelHash,revision:0,stateHash:hash(0),state:{
      account:{rows:Array.from({length:rows},(_,i)=>({id:String(i),values:i===4000?Array.from({length:n},(_,j)=>String(j)):["0","1"]})),stamp:"0"}}},
    replica=createNativeAppReplica(contract,snapshot);
  const read=(...path)=>replica.value("state.account",path);
  assert.equal(read("rows",4000,"values",30000),"30000");
  assert.equal(replica.storageMetrics().materializedCells,0);
  let previous=0;
  for(let i=1;i<=20;i++){
    const receipt={status:"applied",contractHash:contract.contractHash,modelHash:contract.modelHash,
      baseRevision:i-1,baseStateHash:hash(i-1),revision:i,stateHash:hash(i),
      delta:{state:{},views:{},values:{state:{account:{fields:{
        stamp:{value:String(i)},rows:{items:{length:rows,edits:[[4000,{fields:{values:{items:{length:n,edits:[[30000,{value:String(-i)}]]}}}}]]}}
      }}},views:{}}}};
    const before=replica.storageMetrics();
    assert.deepEqual(replica.applyDelta(receipt),[]);
    assert.equal(read("rows",4000,"values",30000),String(-i));assert.equal(read("stamp"),String(i));
    const after=replica.storageMetrics();
    assert.equal(after.materializedCells,0);assert.equal(after.flatCopiedCells,0);
    assert.ok(after.allocatedLeafCells-before.allocatedLeafCells<=256,JSON.stringify(after));
    assert.equal(after.patchedSequenceCells-before.patchedSequenceCells,4);
    previous=i;
  }
  assert.equal(replica.revision(),previous);
  assert.equal(read("rows",4001,"values",0),"0");
  const full=replica.value("state.account");
  assert.equal(full.rows[4000].values[30000],"-20");
  assert.equal(full.rows[4000].values[30001],"30001");
  assert.equal(snapshot.state.account.rows[4000].values[30000],"30000");
  assert.ok(Object.isFrozen(full.rows[4000].values));
  const final=replica.storageMetrics();
  assert.ok(final.materializedCells>=n+rows);
  assert.equal(replica.value("state.account"),full);
  assert.deepEqual(replica.storageMetrics(),final);
});

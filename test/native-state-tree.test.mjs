import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync,writeFileSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {compileNativeState,prepareNativeTypedStateRequest,establishNativeTypedState,prepareNativeStateRequest} from "../src/native-state.mjs";
import {nativeSequenceAt,nativeSequenceEqualRange,lazyNativeSequence,nativeSequenceSet,nativeSequenceValues,persistentNativeSequence,nativeSequenceConcat} from "../src/native-persistent-sequence.mjs";
import {encodeNativeValue} from "../src/native-values.mjs";
const model=[
  "state keys:ints; state total:int;",
  "invariant before.total >= 0;",
  "op edit(i:int,v:int) set keys = ints_set(before.keys,arg.i,arg.v);",
  "op append(v:int) set keys = ints_concat(before.keys,ints(arg.v));",
  "op set_total(n:int) set total = arg.n;",
  "op replace(next:ints) set keys = arg.next;"
].join("\n");
const initial={keys:Array.from({length:100000},(_,i)=>String(i)),total:"0"};
function fixture(t){const dir=mkdtempSync(path.join(tmpdir(),"gs-tree-state-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
const open=dir=>openNativeStateStore(dir,model,{backend:"tree",treeLayout:"ordinal"});
const request=(head,operation,args)=>({expectedRevision:head.revision,expectedStateHash:head.stateHash,operation,arguments:args});
test("verified durable integer pages feed exact machine regions without a flat input snapshot",async t=>{
  const {openNativeStateBlocks}=await import("../src/native-state-blocks.mjs"),
    {maintainNativeStateBlockFiles}=await import("../src/native-state-block-pack.mjs"),
    {copyNativeSequenceWords}=await import("../src/native-persistent-sequence.mjs"),
    {compileNative,nativeArguments,runNativeProgram}=await import("../src/native-language.mjs"),
    {tryNativeOwnedRegion}=await import("../src/native-owned-sequence.mjs"),
    {runNativeBatch}=await import("../src/native-computation.mjs"),
    {createNativeResourcePool}=await import("../src/native-resources.mjs");
  const input=Array.from({length:4097},(_,i)=>BigInt(i%31-15)),n=2048,k=3,
    p=compileNative("fn step(s:ints,i:int,k:int)->ints=ints_set(ints_set(s,i,ints_get(s,i,0)+k),i+1,ints_get(s,i,0)-k); fn stage(s:ints,n:int,k:int)->ints=iterate(step,n,s,k); fn report(s:ints,n:int,k:int)->int=ints_get(stage(s,n,k),n,0)+ints_get(s,0,0);"),
    fn=p.functions.find(f=>f.name==="report"),functions=new Map(p.functions.map(f=>[f.name,f])),
    expected=runNativeProgram(p,"report",{s:input,n,k},{physicalRegions:false});
  for(const layout of ["ordinal","anchored"]){
    const dir=fixture(t),writer=openNativeStateBlocks(dir),reachable=new Map();
    let ref;
    try{ref=writer.persist(input,undefined,undefined,layout);writer.trace(ref,reachable);}finally{writer.close();}
    const pack=maintainNativeStateBlockFiles(dir,reachable);
    assert.ok(pack.packedBlocks>0);
    const sparse=openNativeStateBlocks(dir);
    try{
      const source=sparse.open(ref);
      assert.equal(nativeSequenceAt(source,129),input[129]);
      assert.equal(sparse.metrics().integerConversions,1);
      assert.equal(sparse.metrics().integerPageBytes,0);
    }finally{sparse.close();}
    const reader=openNativeStateBlocks(dir),pool=createNativeResourcePool({maxBytes:1024*1024});
    try{
      const source=reader.open(ref),target=new Int32Array(input.length),args={s:source,n,k};
      assert.equal(reader.metrics().readNodes,0);
      assert.equal(copyNativeSequenceWords(source,target),true);
      assert.deepEqual(Array.from(target,BigInt),input);
      const cold=reader.metrics();
      assert.equal(cold.integerConversions,input.length);
      assert.equal(cold.wordCopiedCells,input.length);
      assert.ok(cold.packedReads>0);assert.ok(cold.integerPageBytes>0);
      for(let i=0;i<3;i++){
        const r=tryNativeOwnedRegion(p,fn,nativeArguments(fn,args),functions,{resources:pool,force:true});
        assert.equal(r.value,expected);assert.equal(r.execution.residentInputCells,input.length);
        assert.equal(r.execution.materializedInputElements,0);assert.equal(r.execution.materializedElements,0);
        assert.equal(nativeSequenceAt(source,0),input[0]);
      }
      assert.equal(runNativeProgram(p,"report",args),expected);
      assert.deepEqual(runNativeBatch(p,[{function:"report",arguments:args},{function:"report",arguments:args}]).values,[expected,expected]);
      const warm=reader.metrics();
      assert.equal(warm.readNodes,cold.readNodes);
      assert.equal(warm.integerConversions,cold.integerConversions);
      const edited=nativeSequenceSet(source,129n,-987n);
      assert.equal(copyNativeSequenceWords(edited,target),true);
      assert.equal(target[129],-987);assert.equal(nativeSequenceAt(source,129),input[129]);
      assert.equal(reader.persist(source,undefined,undefined,layout).hash,ref.hash);
      assert.equal(pool.stats().pinnedBytes,0);
      t.diagnostic(JSON.stringify({layout,cells:input.length,coldNodes:cold.readNodes,
        warmDiskReads:warm.readNodes-cold.readNodes,warmConversions:warm.integerConversions-cold.integerConversions,
        copiedCells:warm.wordCopiedCells,wordPageBytes:warm.integerPageBytes}));
    }finally{reader.close();}
    assert.equal(reader.metrics().integerPageBytes,0);assert.equal(reader.metrics().cacheBytes,0);
    const bounded=openNativeStateBlocks(dir,{cacheNodes:1,cacheBytes:1024});
    try{
      assert.equal(copyNativeSequenceWords(bounded.open(ref),new Int32Array(input.length)),true);
      assert.ok(bounded.metrics().cacheBytes<=1024);
      assert.ok(bounded.metrics().integerPageBytes<=bounded.metrics().cacheBytes);
    }finally{bounded.close();}
  }
});

test("machine-produced persistent versions publish canonical state and retain unchanged blocks",async t=>{
  const {compileNative,nativeArguments,runNativeProgram}=await import("../src/native-language.mjs"),
    {tryNativeOwnedRegion}=await import("../src/native-owned-sequence.mjs"),
    {isNativePersistentSequence,copyNativeSequenceWords,describeNativeSequenceSharing}=await import("../src/native-persistent-sequence.mjs"),
    {createNativeResourcePool}=await import("../src/native-resources.mjs");
  const p=compileNative("fn step(s:ints,i:int,k:int)->ints=ints_set(s,i,ints_get(s,i,0)+k); fn stage(s:ints,n:int,k:int)->ints=iterate(step,n,s,k);"),
    fn=p.functions.find(f=>f.name==="stage"),functions=new Map(p.functions.map(f=>[f.name,f])),
    cells=8192,n=256,input=Array.from({length:cells},(_,i)=>BigInt(i-4096)),
    expected=input.map((v,i)=>i<n?v+3n:v),stateModel="state keys:ints; op replace(next:ints) set keys=arg.next;";
  for(const layout of ["ordinal","anchored"]){
    const directory=fixture(t),independent=fixture(t),openAt=dir=>openNativeStateStore(dir,stateModel,{backend:"tree",treeLayout:layout}),
      resources=createNativeResourcePool({maxBytes:1024*1024});
    let store=openAt(directory),reference=openAt(independent);
    try{
      store.initialize({keys:input});store.close();store=openAt(directory);
      const old=store.typedSnapshot(),args={s:old.state.keys,n,k:3};
      const r=tryNativeOwnedRegion(p,fn,nativeArguments(fn,args),functions,{force:true,resources});
      assert.ok(r);assert.ok(isNativePersistentSequence(r.value));
      assert.equal(r.execution.materializedInputElements,0);
      assert.equal(r.execution.materializedElements,0);
      assert.equal(r.execution.outputCopiedCells,n);
      assert.equal(r.execution.outputCopiedBytes,n*4);
      assert.equal(r.execution.outputReusedCells,cells-n);
      assert.equal(describeNativeSequenceSharing([old.state.keys,r.value]).physicalCells,cells+n);
      // No-op returns the prior value itself; a subsequent machine
      // execution cannot overwrite a previously sealed result.
      const same=tryNativeOwnedRegion(p,fn,nativeArguments(fn,{...args,k:0}),functions,{force:true,resources});
      assert.equal(same.value,old.state.keys);assert.equal(same.execution.outputCopiedCells,0);
      const another=tryNativeOwnedRegion(p,fn,nativeArguments(fn,{...args,k:9}),functions,{force:true,resources});
      assert.equal(nativeSequenceAt(another.value,0),input[0]+9n);
      assert.equal(nativeSequenceAt(r.value,0),expected[0]);assert.equal(nativeSequenceAt(old.state.keys,0),input[0]);
      const words=new Int32Array(cells);
      assert.ok(copyNativeSequenceWords(r.value,words));assert.deepEqual(Array.from(words,BigInt),expected);
      assert.deepEqual(Array.from(runNativeProgram(p,"stage",args)),expected);
      const before=store.storageMetrics(),receipt=store.apply({
        expectedRevision:old.revision,expectedStateHash:old.stateHash,operation:"replace",arguments:{next:r.value}
      },{typed:true}),after=store.storageMetrics();
      assert.equal(receipt.status,"applied");assert.equal(receipt.revision,1);
      assert.ok(after.hashedCells-before.hashedCells<cells);
      assert.ok(after.writtenNodes-before.writtenNodes>0);
      const canonical=reference.initialize({keys:expected});
      assert.equal(receipt.stateHash,canonical.stateHash);
      assert.equal(nativeSequenceAt(old.state.keys,n-1),input[n-1]);
      store.close();store=openAt(directory);
      const restored=store.typedSnapshot();
      assert.equal(restored.stateHash,canonical.stateHash);
      assert.deepEqual(Array.from(restored.state.keys),expected);
      assert.equal(resources.stats().pinnedBytes,0);
      t.diagnostic(JSON.stringify({layout,cells,changedCells:n,outputBytes:r.execution.outputCopiedBytes,
        reusedCells:r.execution.outputReusedCells,hashedCells:after.hashedCells-before.hashedCells,
        writtenNodes:after.writtenNodes-before.writtenNodes}));
    }finally{store.close();reference.close();resources.setBudget(0);}
  }
});

test("durable word admission preserves signed, unsigned and arbitrary-width integer values",async t=>{
  const {openNativeStateBlocks}=await import("../src/native-state-blocks.mjs"),
    {copyNativeSequenceWords}=await import("../src/native-persistent-sequence.mjs");
  const dir=fixture(t),store=openNativeStateBlocks(dir,{cacheNodes:0,cacheBytes:0}),limit=9007199254740991n;
  try{
    for(const values of [[0n,2147483648n,4294967295n],[-limit,-2147483649n,0n,limit],[-(1n<<180n),0n,1n<<180n]]){
      const ref=store.persist(values),source=store.open(ref);
      assert.equal(ref.order,"ascending");
      assert.equal(copyNativeSequenceWords(source,new Int32Array(values.length)),false);
      const narrow=new Uint32Array(values.length),wide=new BigInt64Array(values.length);
      assert.equal(copyNativeSequenceWords(source,narrow),values.every(x=>x>=0n&&x<=4294967295n));
      const exact=values.every(x=>x>=-limit&&x<=limit);
      assert.equal(copyNativeSequenceWords(source,wide),exact);
      if(exact)assert.deepEqual(Array.from(wide),values);
      assert.deepEqual(Array.from(source),values);
      assert.equal(store.persist(values.slice().reverse()).order,"descending");
      assert.equal(store.metrics().integerPageBytes,0);
    }
    const value=store.open(store.persist([1n,2n]));
    store.close();assert.throws(()=>nativeSequenceAt(value,0),/store closed/);
  }finally{store.close();}
});

test("exact interval comparison avoids decoding identical lazy leaves and agrees with different shapes",()=>{
  let decoded=0;
  const a=lazyNativeSequence(100000,(start,count)=>{decoded+=count;return Array.from({length:count},(_,i)=>BigInt(start+i));});
  const b=nativeSequenceSet(nativeSequenceSet(a,10n,-1n),90000n,-2n);
  const before=decoded;
  assert.equal(nativeSequenceEqualRange(a,b,1024,89000),true);
  assert.equal(decoded,before);
  assert.equal(nativeSequenceEqualRange(a,b,0,11),false);
  assert.equal(nativeSequenceEqualRange(a,b,90000,90001),false);
  const flat=Array.from({length:2048},(_,i)=>BigInt(i));
  const x=persistentNativeSequence(flat),y=nativeSequenceConcat(persistentNativeSequence(flat.slice(0,1025)),flat.slice(1025));
  assert.equal(nativeSequenceEqualRange(x,y,123,1987),true);
  let seed=731;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<150;i++){
    const start=rand(2048),end=start+rand(2049-start),at=rand(2048),z=nativeSequenceSet(y,BigInt(at),-7n);
    assert.equal(nativeSequenceEqualRange(x,z,start,end),!(start<=at&&at<end));
  }
});
test("cold sparse point and distant batch edits commit canonical roots without full value materialization",t=>{
  const dir=fixture(t),a=open(dir);
  const initialHead=a.initialize(initial);
  assert.equal(initialHead.stateIdentity,"gs-code/native-state-tree-v1");a.close();
  const b=open(dir);
  try{
    const base=b.typedSnapshot();
    assert.equal(b.storageMetrics().readNodes,0);
    const before=b.storageMetrics();
    const result=b.apply(request(base,"edit",{i:"99998",v:"-7"}),{typed:true});
    assert.equal(result.revision,1);assert.notEqual(result.stateHash,base.stateHash);
    assert.equal(nativeSequenceAt(result.state.keys,99998),-7n);
    assert.equal(nativeSequenceAt(base.state.keys,99998),99998n);
    const after=b.storageMetrics();
    assert.equal(after.writtenNodes-before.writtenNodes,3);
    assert.equal(after.hashedCells-before.hashedCells,672);
    const commit=statSync(path.join(dir,"commits","0000000000000001.json")).size;
    assert.ok(commit<1500);
    t.diagnostic(JSON.stringify({keys:initial.keys.length,readNodes:after.readNodes,decodedCells:after.decodedCells,
      hashedCells:after.hashedCells,writtenNodes:after.writtenNodes,writtenBytes:after.writtenBytes,commitBytes:commit}));
    const old=b.typedSnapshot();
    assert.throws(()=>b.apply({...request(old,"edit",{}),steps:undefined},{typed:true}),/supply an operation or transaction/);
    const head=b.typedSnapshot(),prior=b.storageMetrics(),batch=b.apply({
      expectedRevision:head.revision,expectedStateHash:head.stateHash,steps:[
        {operation:"edit",arguments:{i:"20",v:"-10"}},
        {operation:"edit",arguments:{i:"70000",v:"-11"}}
      ]},{typed:true});
    assert.equal(batch.revision,2);assert.equal(batch.stepsApplied,2);
    assert.equal(nativeSequenceAt(batch.state.keys,20),-10n);assert.equal(nativeSequenceAt(batch.state.keys,70000),-11n);
    const batchMetrics=b.storageMetrics();
    assert.equal(batchMetrics.hashedCells-prior.hashedCells,2048);
    assert.equal(batchMetrics.writtenNodes-prior.writtenNodes,5);
    const expected=[...initial.keys];expected[20]="-10";expected[70000]="-11";expected[99998]="-7";
    const other=open(path.join(dir,"canonical"));
    try{
      const independently=other.initialize({keys:expected,total:"0"});
      assert.equal(independently.stateHash,batch.stateHash);
    }finally{other.close();}
    b.checkpoint();
    const verified=b.audit();assert.equal(verified.decodedCells,100000);
    assert.deepEqual(b.snapshot().state,{keys:expected,total:"0"});
  }finally{b.close();}
  const c=open(dir);try{const cold=c.typedSnapshot();assert.equal(cold.revision,2);assert.equal(c.storageMetrics().readNodes,0);
    assert.equal(nativeSequenceAt(cold.state.keys,70000),-11n);
  }finally{c.close();}
});
test("rejections and previews publish no blocks, concurrent handles detect stale revisions and recover",t=>{
  const dir=fixture(t),a=open(dir),b=open(dir);
  try{
    a.initialize(initial);const head=b.typedSnapshot(),before=b.storageMetrics();
    const preview=b.preview(request(head,"edit",{i:10,v:-5}),{typed:true});
    assert.equal(preview.status,"ok");assert.equal(nativeSequenceAt(preview.after.keys,10),-5n);
    assert.equal(b.typedSnapshot().revision,0);assert.equal(b.storageMetrics().writtenNodes,before.writtenNodes);
    const bad=b.apply({expectedRevision:0,steps:[
      {operation:"edit",arguments:{i:10,v:-5}},
      {operation:"set_total",arguments:{n:-1}}
    ]},{typed:true});
    assert.equal(bad.status,"rejected");assert.equal(bad.failedStep,2);
    assert.equal(b.storageMetrics().writtenNodes,before.writtenNodes);
    assert.equal(nativeSequenceAt(b.typedSnapshot().state.keys,10),10n);
    const first=a.apply(request(head,"append",{v:"9007199254740993123456789"}),{typed:true});
    assert.throws(()=>b.apply(request(head,"edit",{i:0,v:8}),{typed:true}),/Stale/);
    const refreshed=b.typedSnapshot();assert.equal(refreshed.stateHash,first.stateHash);
    assert.equal(nativeSequenceAt(refreshed.state.keys,100000),9007199254740993123456789n);
    const small=b.apply(request(refreshed,"replace",{next:["1","2"]}),{typed:true});
    const scalar=a.apply(request(small,"set_total",{n:3}),{typed:true});
    assert.equal(scalar.revision,3);assert.equal(b.typedSnapshot().state.total,3n);
    assert.deepEqual(b.snapshot().state,{keys:["1","2"],total:"3"});
    const unchanged=b.apply(request(scalar,"set_total",{n:3}),{typed:true});
    assert.equal(unchanged.stateHash,scalar.stateHash);assert.equal(unchanged.writtenFields,0);
  }finally{a.close();b.close();}
});
test("typed and ordinary evaluator agree for actual state transitions and reject forged capabilities",()=>{
  const compiled=compileNativeState(model),typed=establishNativeTypedState(compiled,initial);
  const req={steps:[{operation:"edit",arguments:{i:"2",v:"7"}},{operation:"append",arguments:{v:"9"}},{operation:"set_total",arguments:{n:"3"}}]};
  const a=prepareNativeStateRequest(compiled,initial,req),b=prepareNativeTypedStateRequest(compiled,typed,req);
  assert.deepEqual(Object.fromEntries(Object.entries(b.after).map(([k,v])=>[k,encodeNativeValue(v)])),a.after);
  assert.deepEqual(b.effects,a.effects);
  assert.throws(()=>prepareNativeTypedStateRequest(compiled,{...typed},req),/admitted typed state/);
});
test("cold reads verify touched node identity; independent audit detects damage outside the demanded range",t=>{
  const dir=fixture(t),a=open(dir);
  a.initialize(initial);a.close();
  const blocks=path.join(dir,"state-blocks"),file=readdirSync(blocks).map(n=>path.join(blocks,n)).find(p=>{
    const o=JSON.parse(readFileSync(p,"utf8"));return o.values?.[0]==="99328";
  });
  assert.ok(file);
  const good=readFileSync(file),bad=JSON.parse(good);bad.values[0]="-1";writeFileSync(file,JSON.stringify(bad));
  const b=open(dir);
  try{
    assert.equal(nativeSequenceAt(b.typedSnapshot().state.keys,0),0n);
    assert.throws(()=>nativeSequenceAt(b.typedSnapshot().state.keys,99999),/identity mismatch/);
    assert.throws(()=>b.audit(),/identity mismatch/);
  }finally{b.close();writeFileSync(file,good);}
  const c=open(dir);try{assert.equal(c.audit().status,"verified");}finally{c.close();}
});

test("tree-backed HTTP application performs cold ordered demand, sparse mutations and legacy wire deltas",async t=>{
  const {createNativeApplication}=await import("../src/native-application.mjs");
  const {createNativeHttpServer}=await import("../src/native-http.mjs");
  const ui=model.replace("op edit(i:int,v:int)","view entities:ints = state.keys; view count:int = ints_len(state.keys); op edit(i:int,v:int)")+
    '\nscreen "Tree"; value count "Count" view.count; value total "Total" state.total; repeat entities "Items" view.entities viewport 480; value key "Key" item.key; end; end;';
  const dir=fixture(t),keys=initial.keys.map(k=>String(BigInt(k)*2n)),opts={model:ui,storePath:dir,stateBackend:"tree",treeLayout:"ordinal",solver:"native"};
  const created=await createNativeApplication({...opts,initialState:{keys,total:"0"}});created.close();
  const server=await createNativeHttpServer(opts);
  try{
    await new Promise((resolve,reject)=>{server.server.once("error",reject);server.server.listen(0,"127.0.0.1",resolve);});
    const origin="http://127.0.0.1:"+server.server.address().port,contractHash=server.contract.contractHash;
    const post=async(p,body)=>{
      const r=await fetch(origin+p,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
      return {status:r.status,body:await r.json()};
    };
    const base=s=>({contractHash,expectedRevision:s.revision,expectedStateHash:s.stateHash});
    assert.equal(server.storageMetrics().readNodes,0);
    const first=await post("/api/demand",{contractHash,presentation:true});
    assert.equal(first.status,200);assert.equal(first.body.views.count,"100000");
    assert.equal(first.body.windows[0].length,100000);
    assert.ok(server.storageMetrics().decodedCells<=2048);
    const far=await post("/api/demand",{...base(first.body),windows:[{id:"entities",start:99995,count:5,track:["199998","-1"]}]});
    assert.equal(far.status,200);assert.deepEqual(far.body.windows[0].keys,keys.slice(-5));
    assert.deepEqual(far.body.windows[0].locations,[["199998",99999],["-1",null]]);
    const preview=await post("/api/preview",{...base(first.body),operation:"edit",arguments:{i:"99998",v:"199997"},response:"presentation"});
    assert.equal(preview.status,200);assert.equal(preview.body.status,"ok");
    assert.deepEqual(preview.body.changed,[{field:"keys",beforeLength:100000,afterLength:100000}]);
    const applied=await post("/api/apply",{...base(first.body),operation:"edit",arguments:{i:"99998",v:"199997"},response:"presentation",
      windows:[{id:"entities",start:99995,count:5,track:["199996","199997"]}]});
    assert.equal(applied.status,200);assert.equal(applied.body.status,"applied");assert.equal(applied.body.revision,1);
    assert.deepEqual(applied.body.snapshot.windows[0].keys,["199990","199992","199994","199997","199998"]);
    assert.deepEqual(applied.body.snapshot.windows[0].locations,[["199996",null],["199997",99998]]);
    const metrics=server.storageMetrics();
    assert.equal(metrics.mode,"tree");assert.ok(metrics.decodedCells<10000);
    assert.equal(metrics.hashedCells,672);assert.equal(metrics.writtenNodes,3);
    t.diagnostic(JSON.stringify({coldTreeHTTP:metrics,initialResponseBytes:Buffer.byteLength(JSON.stringify(first.body)),
      mutationResponseBytes:Buffer.byteLength(JSON.stringify(applied.body))}));
    const stale=await post("/api/apply",{...base(first.body),operation:"append",arguments:{v:"200000"},response:"presentation"});
    assert.equal(stale.status,409);
    const delta=await post("/api/apply",{...base(applied.body),operation:"append",arguments:{v:"200000"},response:"sequence-delta"});
    assert.equal(delta.status,200);
    assert.deepEqual(delta.body.delta.sequences.state.keys.edits,[[100000,0,["200000"]]]);
    assert.deepEqual(delta.body.delta.sequences.views.entities.edits,[[100000,0,["200000"]]]);
    const full=await(await fetch(origin+"/api/state")).json();
    assert.equal(full.revision,2);assert.equal(full.state.keys.at(-1),"200000");
    assert.equal(full.views.count,"100001");
  }finally{await server.close();}
  const reopened=await createNativeApplication(opts);
  try{assert.equal(reopened.storageMetrics().readNodes,0);const data=reopened.demand({contractHash:reopened.contract.contractHash,
    ranges:[{binding:"state.keys",start:99998,count:3}]});
    assert.deepEqual(data.ranges[0].values,["199997","199998","200000"]);assert.equal(data.revision,2);
  }finally{reopened.close();}
});
test("explicit migration preserves source values and revision while changing identity scheme",t=>{
  const dir=fixture(t),source=path.join(dir,"legacy.sqlite"),target=path.join(dir,"tree");
  const a=openNativeStateStore(source,model);a.initialize({keys:["7","9"],total:"0"});
  a.apply({expectedRevision:0,operation:"set_total",arguments:{n:"8"}});a.close();
  return import("../src/native-state-store.mjs").then(({migrateNativeStateStore})=>{
    const migrated=migrateNativeStateStore(source,target,model,{backend:"tree"});
    assert.equal(migrated.revision,1);assert.deepEqual(migrated.state,{keys:["7","9"],total:"8"});
    assert.notEqual(migrated.sourceStateHash,migrated.stateHash);
    assert.equal(migrateNativeStateStore(source,target,model,{backend:"tree"}).stateHash,migrated.stateHash);
    const legacy=openNativeStateStore(source,model);
    try{assert.equal(legacy.snapshot().stateHash,migrated.sourceStateHash);}finally{legacy.close();}
  });
});

test("recursive typed state blocks restore only demanded paths and publish only changed ordinal blocks",t=>{
  const source=[
    "state account:record(rows:seq(record(id:int,values:ints)),tags:seq(text));",
    "state selection:choice(empty:record(),ready:record(flags:seq(bool))); state total:int;",
    "invariant before.total>=0;",
    "op edit(i:int,j:int,v:int) set account=let row=seq_get(before.account.rows,arg.i,record(id:-1,values:ints())) in record(rows:seq_set(before.account.rows,arg.i,record(id:row.id,values:ints_set(row.values,arg.j,arg.v))),tags:before.account.tags);",
    "op clear() set selection=variant(choice(empty:record(),ready:record(flags:seq(bool))),\"empty\",record());",
    "op set_total(v:int) set total=arg.v;"
  ].join("\n"),dir=fixture(t),n=4096,
    rows=Array.from({length:n},(_,i)=>({id:String(i),values:i===n-1?Array.from({length:n},(_,j)=>String(j)):["1","2"]})),
    initial={account:{rows,tags:Array.from({length:2048},(_,i)=>"tag"+i)},selection:{tag:"ready",value:{flags:[true,false,true]}},total:"0"};
  const open=()=>openNativeStateStore(dir,source,{backend:"tree",treeLayout:"ordinal"}),a=open();
  const genesis=a.initialize(initial);a.close();
  const b=open();
  try{
    const base=b.typedSnapshot();
    assert.equal(b.storageMetrics().readNodes,0);
    assert.equal(base.state.account.rows.values.length,n);
    assert.equal(base.state.selection.tag,"ready");
    const oldRow=nativeSequenceAt(base.state.account.rows.values,n-1);
    assert.equal(nativeSequenceAt(oldRow.values,n-2),BigInt(n-2));
    assert.ok(b.storageMetrics().decodedCells<=2048);
    const before=b.storageMetrics(),applied=b.apply(request(base,"edit",{i:n-1,j:n-2,v:-7}),{typed:true});
    assert.equal(applied.revision,1);
    const row=nativeSequenceAt(applied.state.account.rows.values,n-1);
    assert.equal(nativeSequenceAt(row.values,n-2),-7n);
    assert.equal(nativeSequenceAt(oldRow.values,n-2),BigInt(n-2));
    assert.equal(applied.state.account.tags,base.state.account.tags);
    const after=b.storageMetrics();
    assert.equal(after.hashedCells-before.hashedCells,2048);
    assert.equal(after.writtenNodes-before.writtenNodes,4);
    const commit=statSync(path.join(dir,"commits","0000000000000001.json")).size;
    assert.ok(commit<1800);
    const rejected=b.apply({expectedRevision:1,steps:[
      {operation:"edit",arguments:{i:n-1,j:0,v:999}},{operation:"set_total",arguments:{v:-1}}
    ]},{typed:true});
    assert.equal(rejected.status,"rejected");assert.equal(b.typedSnapshot().stateHash,applied.stateHash);
    assert.equal(b.storageMetrics().writtenNodes,after.writtenNodes);
    const expected=structuredClone(initial);expected.account.rows[n-1].values[n-2]="-7";
    const independent=openNativeStateStore(path.join(dir,"independent"),source,{backend:"tree",treeLayout:"ordinal"});
    try{assert.equal(independent.initialize(expected).stateHash,applied.stateHash);}
    finally{independent.close();}
    const cleared=b.apply(request(applied,"clear",{}),{typed:true});
    assert.equal(cleared.state.selection.tag,"empty");
    assert.equal(b.audit().status,"verified");
    if(b.maintain){
      const maintained=b.maintain({pack:false,reclaim:true});
      assert.equal(maintained.status,"maintained");
      assert.equal(nativeSequenceAt(oldRow.values,n-2),BigInt(n-2));
      assert.equal(nativeSequenceAt(base.state.selection.value.flags.values,0),true);
    }
    b.checkpoint({maintenance:false});
    expected.selection={tag:"empty",value:{}};
    assert.deepEqual(b.snapshot().state,expected);
    t.diagnostic(JSON.stringify({rows:n,nestedIntegers:n,readNodes:after.readNodes,hashedCells:after.hashedCells-before.hashedCells,
      writtenNodes:after.writtenNodes-before.writtenNodes,writtenBytes:after.writtenBytes-before.writtenBytes,commitBytes:commit}));
  }finally{b.close();}
  const cold=open();try{
    const snap=cold.typedSnapshot();
    assert.equal(snap.revision,2);assert.equal(cold.storageMetrics().readNodes,0);
    assert.equal(nativeSequenceAt(nativeSequenceAt(snap.state.account.rows.values,n-1).values,n-2),-7n);
  }finally{cold.close();}
});

test("older inline structural tree roots keep their exact identity and remain writable",async t=>{
  const {openNativeJournal}=await import("../src/native-journal.mjs"),{hashObject}=await import("../src/snapshot.mjs");
  const source="state rows:seq(record(n:int,ok:bool)); op change(n:int) set rows=seq_set(before.rows,0,record(n:arg.n,ok:true));",
    dir=fixture(t),model=compileNativeState(source),schema="gs-code/native-state-tree-v1",
    fields={rows:{value:[{n:"1",ok:false}]}},stateHash=hashObject({schema,modelHash:model.modelHash,fields});
  openNativeJournal(dir,{kind:"runtime-state-tree",identity:model.modelHash,initial:{schema,modelHash:model.modelHash,revision:0,stateHash,fields}});
  const store=openNativeStateStore(dir,model,{backend:"tree"});
  try{
    assert.equal(store.snapshot().stateHash,stateHash);
    const next=store.apply({expectedRevision:0,operation:"change",arguments:{n:2}});
    assert.deepEqual(next.state.rows,[{n:"2",ok:true}]);
    const updated={rows:{value:next.state.rows}};
    assert.equal(next.stateHash,hashObject({schema,modelHash:model.modelHash,fields:updated}));
    assert.equal(store.storageMetrics().writtenNodes,0);
  }finally{store.close();}
});

test("typed tree application supports cold bounded ranges for nested sequence elements",async t=>{
  const {createNativeApplication}=await import("../src/native-application.mjs");
  const source=[
    "state rows:seq(record(id:int,values:seq(text)));",
    "view count:int=seq_len(state.rows);",
    "view exposed:seq(record(id:int,values:seq(text)))=state.rows;",
    "op replace(i:int,id:int) set rows=seq_set(before.rows,arg.i,record(id:arg.id,values:seq(text,\"new\")));",
    "screen \"Typed\"; value count \"Count\" view.count; end;"
  ].join("\n"),dir=fixture(t),n=4096,opts={model:source,storePath:dir,stateBackend:"tree",solver:"native"};
  const created=await createNativeApplication({...opts,initialState:{rows:Array.from({length:n},(_,i)=>({id:String(i),values:[String(i),"label"]}))}});
  created.close();
  const app=await createNativeApplication(opts);
  try{
    assert.equal(app.contract.transaction.sequenceRanges,true);
    assert.equal(app.contract.transaction.sequenceDelta,true);
    assert.equal(app.storageMetrics().readNodes,0);
    const value=app.demand({contractHash:app.contract.contractHash,ranges:[
      {binding:"state.rows",start:n-2,count:2},{binding:"view.exposed",start:n-1,count:1}]});
    assert.deepEqual(value.ranges[0].values,[{id:String(n-2),values:[String(n-2),"label"]},{id:String(n-1),values:[String(n-1),"label"]}]);
    assert.deepEqual(value.ranges[1].values,value.ranges[0].values.slice(1));
    assert.ok(app.storageMetrics().decodedCells<n*2);
  }finally{app.close();}
});

test("content-anchored durable roots reuse shifted cells and converge to independent canonical identity",async t=>{
  const {openNativeStateBlocks}=await import("../src/native-state-blocks.mjs");
  const {nativeSequenceSplices}=await import("../src/native-persistent-sequence.mjs");
  const dir=fixture(t),n=131072,values=Array.from({length:n},(_,i)=>BigInt(i*17+3)),
    root=persistentNativeSequence(values),a=openNativeStateBlocks(path.join(dir,"blocks"));
  const base=a.persist(root,undefined,undefined,"anchored");a.close();
  const b=openNativeStateBlocks(path.join(dir,"blocks"));
  try{
    const cold=b.open(base);
    assert.equal(b.metrics().readNodes,0);
    const changed=nativeSequenceSplices(cold,[{at:37,remove:0,insert:[616n]}]);
    const before=b.metrics(),next=b.persist(changed,cold,base,"anchored"),after=b.metrics();
    assert.ok(next.chunks>1);
    assert.ok(after.hashedCells-before.hashedCells<8192,JSON.stringify(after));
    assert.ok(after.writtenBytes-before.writtenBytes<100000,JSON.stringify(after));
    assert.ok(after.reusedDirectories-before.reusedDirectories>0,JSON.stringify(after));
    assert.ok(after.reusedChunks-before.reusedChunks>=next.chunks-2,JSON.stringify(after));
    assert.ok(after.readNodes-before.readNodes<=3,JSON.stringify(after));
    const wire=values.slice();wire.splice(37,0,616n);
    const independent=openNativeStateBlocks(path.join(dir,"independent"));
    try{assert.deepEqual(independent.persist(persistentNativeSequence(wire),undefined,undefined,"anchored"),next);}
    finally{independent.close();}
    const restored=b.open(next);
    assert.deepEqual(b.range(next,n-3,4),wire.slice(n-3,n+1));
    assert.equal(nativeSequenceAt(cold,37),values[37]);
    assert.equal(nativeSequenceAt(restored,37),616n);
    assert.equal(b.keyLocator(restored)?.(String(wire.at(-1))),n);
    const deleted=nativeSequenceSplices(restored,[{at:37,remove:1,insert:[]}]);
    const back=b.persist(deleted,restored,next,"anchored");
    assert.deepEqual(back,base);
    b.traceValue("ints",{sequence:next},new Map(),"anchored");
    t.diagnostic(JSON.stringify({elements:n,hashedCells:after.hashedCells-before.hashedCells,writtenNodes:after.writtenNodes-before.writtenNodes,
      writtenBytes:after.writtenBytes-before.writtenBytes,readNodes:after.readNodes-before.readNodes,chunks:next.chunks,
      reusedChunks:after.reusedChunks-before.reusedChunks,reusedDirectories:after.reusedDirectories-before.reusedDirectories,
      builtDirectories:after.builtDirectories-before.builtDirectories}));
  }finally{b.close();}
});

test("anchored partitions remain canonical across arbitrary edits and repeated typed values",async t=>{
  const {openNativeStateBlocks}=await import("../src/native-state-blocks.mjs");
  const {nativeTypedStorageSplices}=await import("../src/native-persistent-sequence.mjs");
  const {persistentNativeSequenceValue,nativeCollectionStorage}=await import("../src/native-values.mjs");
  const dir=fixture(t),type="seq(record(id:int,tag:text))",
    item=i=>Object.freeze({id:BigInt(i),tag:i%3===0?"00":"same"});
  let flat=Array.from({length:4096},(_,i)=>item(i%31)),seed=391;
  const a=openNativeStateBlocks(path.join(dir,"a")),b=openNativeStateBlocks(path.join(dir,"b"));
  const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  try{
    let value=persistentNativeSequenceValue(type,flat),ref=a.persist(value,undefined,undefined,"anchored");
    for(let i=0;i<30;i++){
      const at=rand(flat.length+1),remove=rand(Math.min(flat.length-at,17)+1),
        insert=Array.from({length:rand(12)+1},()=>item(rand(91)-45));
      const storage=nativeTypedStorageSplices(nativeCollectionStorage(value),[{at,remove,insert}]),
        next=persistentNativeSequenceValue(type,storage);
      flat=flat.slice();flat.splice(at,remove,...insert);
      const current=a.persist(next,value,ref,"anchored"),
        independent=b.persist(persistentNativeSequenceValue(type,flat.slice()),undefined,undefined,"anchored");
      assert.deepEqual(current,independent,"edit "+i);
      assert.deepEqual(encodeNativeValue(a.open(current)),flat.map(encodeNativeValue));
      a.traceValue(type,{sequence:current},new Map(),"anchored");
      value=next;ref=current;
    }
  }finally{a.close();b.close();}
});

test("new tree journals use anchored identity by default; v1 and v2 survive cold publication and maintenance",t=>{
  const dir=fixture(t),source="state keys:ints; op prepend(v:int) set keys=ints_concat(ints(arg.v),before.keys); op replace(xs:ints) set keys=arg.xs;",
    values=Array.from({length:32768},(_,i)=>String(i)),a=openNativeStateStore(dir,source,{backend:"tree"});
  const initial=a.initialize({keys:values});assert.equal(initial.stateIdentity,"gs-code/native-state-tree-v2");a.close();
  const b=openNativeStateStore(dir,source,{backend:"tree",treeLayout:"ordinal"});
  try{
    assert.equal(b.stateIdentity(),initial.stateIdentity);
    const old=b.typedSnapshot();
    assert.equal(b.storageMetrics().readNodes,0);
    const applied=b.apply(request(old,"prepend",{v:-1}),{typed:true});
    assert.equal(applied.stateIdentity,initial.stateIdentity);
    assert.ok(b.storageMetrics().hashedCells<8192);
    assert.equal(nativeSequenceAt(applied.state.keys,32768),32767n);
    const checkpoint=b.checkpoint();
    assert.equal(checkpoint.maintenance.status,"maintained");
    assert.equal(nativeSequenceAt(old.state.keys,32767),32767n);
    assert.equal(b.audit().status,"verified");
    const restored=b.apply(request(applied,"replace",{xs:values}),{typed:true});
    assert.equal(restored.stateHash,initial.stateHash);
  }finally{b.close();}
  const c=openNativeStateStore(dir,source,{backend:"tree"});
  try{assert.equal(c.typedSnapshot().stateHash,initial.stateHash);assert.equal(c.stateIdentity(),initial.stateIdentity);}
  finally{c.close();}
  const legacyDir=path.join(dir,"legacy"),legacy=openNativeStateStore(legacyDir,source,{backend:"tree",treeLayout:"ordinal"});
  const first=legacy.initialize({keys:values});legacy.close();
  const reopened=openNativeStateStore(legacyDir,source,{backend:"tree"});
  try{
    assert.equal(reopened.stateIdentity(),"gs-code/native-state-tree-v1");
    assert.equal(reopened.typedSnapshot().stateHash,first.stateHash);
    assert.equal(reopened.apply(request(first,"prepend",{v:-1}),{typed:true}).stateIdentity,first.stateIdentity);
    assert.equal(reopened.audit().status,"verified");
  }finally{reopened.close();}
});

test("anchored directory reuses canonical spans across changed chunk counts and an extended short terminal leaf",async t=>{
  const {openNativeStateBlocks}=await import("../src/native-state-blocks.mjs");
  const {nativeSequenceSplices}=await import("../src/native-persistent-sequence.mjs");
  const dir=fixture(t),a=openNativeStateBlocks(path.join(dir,"a")),b=openNativeStateBlocks(path.join(dir,"b"));
  let flat=Array.from({length:65537},(_,i)=>BigInt(i*31+5)),value=persistentNativeSequence(flat);
  let ref=a.persist(value,undefined,undefined,"anchored");
  try{
    assert.ok(ref.chunks>32);
    const edits=[
      [{at:flat.length,remove:0,insert:Array.from({length:1701},(_,i)=>-BigInt(i+1))}],
      [{at:31,remove:1600,insert:[-900n,-901n]},{at:20001,remove:2,insert:[77n,88n,99n]}],
      [{at:0,remove:0,insert:Array.from({length:1400},()=>19n)}],
      [{at:7000,remove:2048,insert:[]},{at:45000,remove:1,insert:[-9n]}]
    ];
    for(const patch of edits){
      const next=nativeSequenceSplices(value,patch),expected=flat.slice();
      for(const {at,remove,insert} of patch.slice().reverse())expected.splice(at,remove,...insert);
      const current=a.persist(next,value,ref,"anchored");
      const independent=b.persist(persistentNativeSequence(expected),undefined,undefined,"anchored");
      assert.deepEqual(current,independent);
      assert.deepEqual(a.range(current,0,current.length),expected);
      a.traceValue("ints",{sequence:current},new Map(),"anchored");
      value=next;flat=expected;ref=current;
    }
  }finally{a.close();b.close();}
});

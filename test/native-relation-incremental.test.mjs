import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createNativeRelations} from "../src/native-relations.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";
const model=readFileSync(new URL("../examples/native-logistics-relations.gs",import.meta.url),"utf8");
const initial={orders:[{id:1,customer:"A",revenue:100,completed:true},{id:2,customer:"B",revenue:80,completed:true}],
  expenses:[{id:11,order_id:1,amount:30},{id:22,order_id:2,amount:5}]};
const up=(relation,row)=>({relation,op:"upsert",row});
const del=(relation,id)=>({relation,op:"delete",key:{id}});
const expense=(id,order_id,amount)=>up("expenses",{id,order_id,amount});
const read=(e,customer)=>e.query({relation:"customer_profit",key:{customer}});
const options={adaptive:false,pointMemo:{minWork:0}};
function warm(e,relation,key){
  for(let i=0;i<2;i++)e.query({relation,key});
  assert.equal(e.query({relation,key}).work.memoHits,1);
}

test("hot aggregate states receive net changes through dormant joins and nested groups",()=>{
  const a=createNativeRelations(model,{initial,residency:options}),b=createNativeRelations(model,{initial,residency:{pointMemo:false}});
  for(const customer of ["A","B","C"])warm(a,"customer_profit",{customer});
  const first={expectedRevision:0,changes:[expense(11,1,40)]};
  assert.equal(a.preview(first).work.incrementalPatches,0);
  assert.equal(read(a,"A").row.profit,"70");
  assert.throws(()=>a.apply(first,()=>{throw new Error("write failed");}),/write failed/);
  assert.equal(read(a,"A").row.profit,"70");
  const batches=[first.changes,
    [expense(11,2,40),up("orders",{id:2,customer:"C",revenue:80,completed:true})],
    [up("orders",{id:1,customer:"B",revenue:150,completed:true}),expense(33,1,10)],
    [del("expenses",22),del("expenses",11),expense(44,2,0)],
    [del("expenses",44),del("orders",2)],
    [expense(11,1,-10),up("orders",{id:1,customer:"A",revenue:10,completed:false})],
    [up("orders",{id:1,customer:"A",revenue:10,completed:true}),expense(33,1,5)]];
  for(let i=0;i<batches.length;i++){
    const req={expectedRevision:i,changes:batches[i]};
    const result=a.apply(req);b.apply(req);
    assert.equal(result.work.incrementalFallbacks,0);
    assert.ok(result.work.incrementalPatches>0);
    for(const customer of ["A","B","C"]){
      const cached=read(a,customer);
      assert.equal(cached.work.memoHits,1);
      assert.equal(cached.work.groupRows,0);
      assert.deepEqual(cached.row,read(b,customer).row);
    }
    assert.equal(a.storageStats().derivedRows,0);
  }
  const memo=a.residencyStats().pointMemo;
  assert.equal(memo.managedEntries,3);
  assert.equal(memo.invalidations,0);
  assert.ok(memo.incrementalUpdates>=batches.length);
});

test("simultaneous many-to-many and self-join deltas match full recomputation",()=>{
  const source=`relation a(id:int,k:int,v:int) key(id); relation b(id:int,k:int,v:int) key(id);
    join j from a,b on (left.k,right.k) where left.v+right.v>=0 select k:int=left.k,value:int=left.v*right.v;
    join self from a,a on (left.k,right.k) where left.id!=right.id select k:int=left.k,value:int=left.v-right.v;
    group gj from j by k:int=row.k aggregate sum=sum(row.value),n=count();
    group gs from self by k:int=row.k aggregate sum=sum(row.value);
    group global from gs aggregate sum=sum(row.sum),n=count();`;
  const init={a:[{id:1,k:1,v:2},{id:2,k:1,v:4},{id:3,k:2,v:-1}],b:[{id:1,k:1,v:1},{id:2,k:1,v:5},{id:3,k:2,v:2}]};
  const a=createNativeRelations(source,{initial:init,residency:options}),b=createNativeRelations(source,{initial:init,residency:{pointMemo:false}});
  const targets=["gj","gs"].flatMap(relation=>[1,2,3].map(k=>({relation,key:{k}})));
  // Include a global aggregate over an unmaterialized grouped source.
  // Its initial whole-relation read materializes that source, and
  // subsequent deltas should reuse the already active boundary.
  targets.push({relation:"global",key:{}});
  for(const {relation,key} of targets)warm(a,relation,key);
  let seed=12345;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  let revision=0;
  for(let i=0;i<80;i++){
    const changes=Array.from({length:1+random(5)},()=>{
      const relation=random(2)?"a":"b",id=random(9);
      return random(4)?up(relation,{id,k:1+random(3),v:random(13)-6}):del(relation,id);
    });
    const request={expectedRevision:revision,changes};
    const result=a.apply(request),reference=b.apply(request);
    assert.equal(result.revision,reference.revision);revision=result.revision;
    for(const target of targets)assert.deepEqual(a.query(target).row,b.query(target).row);
    assert.equal(result.work.incrementalFallbacks,0);
  }
  assert.ok(a.residencyStats().pointMemo.incrementalUpdates>0);
});

test("bounded sparse work can fall back without retaining stale data or activating views",()=>{
  const e=createNativeRelations(model,{initial,residency:{...options,deltaWork:1}});
  warm(e,"customer_profit",{customer:"A"});warm(e,"customer_profit",{customer:"B"});
  const result=e.apply({expectedRevision:0,changes:[expense(11,1,42)]});
  assert.equal(result.work.incrementalFallbacks,2);
  assert.equal(e.residencyStats().pointMemo.managedEntries,0);
  assert.equal(read(e,"A").row.profit,"58");
  assert.equal(read(e,"A").work.memoHits,1);
  assert.equal(e.storageStats().derivedRows,0);
});
test("a reclaimed index permits exact small-source maintenance without rebuilding it",()=>{
  const e=createNativeRelations(model,{initial,residency:{...options,maxDemandIndexEntries:0}});
  warm(e,"customer_profit",{customer:"A"});
  assert.equal(e.storageStats().indexes,0);
  const result=e.apply({expectedRevision:0,changes:[expense(11,1,42)]});
  assert.equal(result.work.incrementalPatches,1);
  assert.equal(e.storageStats().indexes,0);
  const row=read(e,"A");assert.equal(row.work.memoHits,1);assert.equal(row.row.profit,"58");
});

test("incremental point state remains consistent with durable replay and explicit activation",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-inc-rel-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,model,{initial,residency:options}),b=openNativeRelationsStore(dir,model);
  warm(a,"customer_profit",{customer:"A"});warm(a,"customer_profit",{customer:"B"});
  b.apply({expectedRevision:0,changes:[expense(11,1,40)]});
  const next=read(a,"A");assert.equal(next.replayed,1);assert.equal(next.work.memoHits,1);assert.equal(next.row.profit,"60");
  assert.equal(read(a,"B").work.memoHits,1);
  a.query({relation:"customer_profit",limit:0});
  assert.equal(a.residencyStats().pointMemo.managedEntries,0);
  b.apply({expectedRevision:1,changes:[expense(22,2,15)]});
  assert.equal(read(a,"B").row.profit,"65");
});

test("hidden group multiplicity, projections and zero sums are maintained without full group reads",()=>{
  const source="relation a(id:int,k:int,v:int) key(id); derive positive from a where row.v>=0 select k:int=row.k,v:int=row.v; group g from positive by k:int=row.k aggregate total=sum(row.v);";
  const initial={a:[{id:1,k:1,v:0},{id:2,k:1,v:0},{id:3,k:2,v:1}]};
  const e=createNativeRelations(source,{initial,residency:options});
  warm(e,"g",{k:1});warm(e,"g",{k:2});
  const q=k=>e.query({relation:"g",key:{k}});
  e.apply({expectedRevision:0,changes:[del("a",1)]});
  assert.equal(q(1).row.total,"0");assert.equal(q(1).work.memoHits,1);
  e.apply({expectedRevision:1,changes:[up("a",{id:2,k:1,v:-1})]});
  assert.equal(q(1).row,null);assert.equal(q(1).work.memoHits,1);
  e.apply({expectedRevision:2,changes:[up("a",{id:2,k:2,v:4}),del("a",3)]});
  assert.equal(q(2).row.total,"4");assert.equal(q(2).work.memoHits,1);
  assert.equal(e.storageStats().derivedRows,0);
});

test("declarative actions and direct queries share one incremental demand identity",()=>{
  const source=`relation entries(id:int,account:int,value:int) key(id);
    group totals from entries by account:int=row.account aggregate total=sum(row.value),n=count();
    action balance(account:int)
      read t from totals(account=arg.account);
      return (total=present.t?t.total:0,n=present.t?t.n:0);
    end;
    action revise(id:int,value:int)
      read e from entries(id=arg.id);
      require present.e else "missing";
      read t from totals(account=e.account);
      set e(value=arg.value);
      return (before=t.total);
    end;
    action rejected(id:int)
      read e from entries(id=arg.id);
      read t from totals(account=e.account);
      set e(value=0);
      require false else "rejected";
      return ();
    end;`;
  const initial={entries:[{id:1,account:1,value:7},{id:2,account:1,value:11},{id:3,account:2,value:5}]};
  const e=createNativeRelations(source,{initial,residency:options});
  const balance=account=>e.preview({operation:"balance",arguments:{account},limit:0});
  warm(e,"totals",{account:1});
  assert.equal(balance(1).readWork.memoHits,1);
  assert.equal(balance(1).readWork.groupRows,0);
  balance(2);balance(2);
  assert.equal(e.query({relation:"totals",key:{account:2}}).work.memoHits,1);
  assert.equal(e.residencyStats().pointMemo.managedEntries,2);
  const change={operation:"revise",arguments:{id:1,value:20},expectedRevision:0,limit:0};
  assert.deepEqual(e.preview(change).result,{before:"18"});
  assert.deepEqual(balance(1).result,{n:"2",total:"18"});
  assert.equal(e.apply(change).work.incrementalPatches,1);
  assert.deepEqual(balance(1).result,{n:"2",total:"31"});
  assert.equal(balance(1).readWork.memoHits,1);
  assert.deepEqual(balance(2).result,{n:"1",total:"5"});
  assert.throws(()=>e.apply({operation:"rejected",arguments:{id:1}}),/action rejected: rejected/);
  assert.deepEqual(balance(1).result,{n:"2",total:"31"});
  assert.equal(e.describe().revision,1);
  assert.equal(e.storageStats().derivedRows,0);
  e.apply({expectedRevision:1,changes:[del("entries",1),del("entries",2)]});
  const absent=balance(1);
  assert.deepEqual(absent.result,{n:"0",total:"0"});
  assert.equal(absent.readWork.memoHits,1);
});

test("action demand retains exact aggregate values through durable replay and reopen",t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-action-demand-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const source=`relation r(id:int,value:int) key(id);
    group total from r aggregate sum=sum(row.value);
    action read_total()
      read t from total();
      return (sum=t.sum);
    end;`;
  const a=openNativeRelationsStore(dir,source,{initial:{r:[{id:1,value:4},{id:2,value:7}]},residency:options});
  const b=openNativeRelationsStore(dir,source,{residency:options});
  const req={operation:"read_total",arguments:{},limit:0};
  a.preview(req);a.preview(req);
  assert.equal(a.preview(req).readWork.memoHits,1);
  b.apply({expectedRevision:0,changes:[up("r",{id:1,value:9})]});
  const result=a.preview(req);
  assert.equal(result.replayed,1);
  assert.equal(result.readWork.memoHits,1);
  assert.deepEqual(result.result,{sum:"16"});
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,source,{residency:options});
  assert.deepEqual(reopened.preview(req).result,{sum:"16"});
  assert.equal(reopened.describe().revision,1);
});

test("demand projection follows equal join keys through nested groups and changes with resident keys",()=>{
  const source=`relation members(chat:int,user:int,enabled:bool) key(chat,user);
    relation messages(id:int,chat:int,amount:int,kind:text) key(id);
    relation prefs(user:int,enabled:bool) key(user);
    join delivered from members,messages on (left.chat,right.chat) where left.enabled
      select user:int=left.user,chat:int=left.chat,kind:text=right.kind,amount:int=right.amount;
    group units from delivered by user:int=row.user,chat:int=row.chat,kind:text=row.kind aggregate amount=sum(row.amount);
    join admitted from prefs,units on (left.user,right.user) where left.enabled
      select user:int=left.user,chat:int=right.chat,kind:text=right.kind,amount:int=right.amount;
    group totals from admitted by user:int=row.user,kind:text=row.kind aggregate total=sum(row.amount),n=count();`;
  const initial={members:[],messages:[],prefs:[]};
  for(let u=1;u<=300;u++){
    initial.members.push({chat:u,user:u,enabled:true});initial.prefs.push({user:u,enabled:true});
    initial.messages.push({id:2*u,chat:u,amount:u,kind:"a"},{id:2*u+1,chat:u,amount:-u,kind:"b"});
  }
  const e=createNativeRelations(source,{initial,residency:{...options,deltaWork:1000}}),
    ref=createNativeRelations(source,{initial,residency:{pointMemo:false}});
  ref.query({relation:"totals",limit:0});
  const demands=[{user:1,kind:"a"},{user:1,kind:"b"}],read=key=>e.query({relation:"totals",key});
  for(const key of demands)warm(e,"totals",key);
  let rev=0;
  function apply(changes,{boundedBroadDemand=false}={}){
    const req={expectedRevision:rev,changes};
    const result=e.apply(req);ref.apply(req);rev=result.revision;
    assert.ok(result.work.incrementalWork<=1000);
    if(!boundedBroadDemand)assert.equal(result.work.incrementalFallbacks,0);
    for(const key of demands){
      const r=read(key);assert.deepEqual(r.row,ref.query({relation:"totals",key}).row);
      if(!result.work.incrementalFallbacks)assert.equal(r.work.memoHits,1);
      else {read(key);assert.equal(read(key).work.memoHits,1);}
    }
    assert.equal(e.storageStats().derivedRows,0);
    return result;
  }
  const outside=apply([up("messages",{id:600,chat:300,amount:7,kind:"a"})]);
  assert.equal(outside.work.incrementalJoinPairs,0);
  assert.equal(outside.work.incrementalPatches,0);
  assert.ok(outside.work.incrementalWork<100);
  apply([up("messages",{id:600,chat:1,amount:7,kind:"b"}),up("prefs",{user:1,enabled:false})]);
  apply([up("prefs",{user:1,enabled:true}),up("messages",{id:600,chat:1,amount:-7,kind:"a"})]);
  assert.equal(read({user:1,kind:"a"}).row.total,"-6");
  // An additional managed user changes the common projection. It must
  // not inherit the earlier restriction after admission.
  demands.push({user:300,kind:"a"});warm(e,"totals",demands.at(-1));
  apply([up("messages",{id:600,chat:300,amount:13,kind:"a"})]);
  assert.equal(read(demands.at(-1)).row.total,"13");
  // Diverse demand keys no longer share a fixed component. The ordinary
  // derivative may reach the deliberately small transaction budget; in
  // that case exact readmission must preserve the result without stale rows.
  apply([up("members",{chat:300,user:1,enabled:true}),up("messages",{id:600,chat:300,amount:20,kind:"b"}),del("messages",2)],{boundedBroadDemand:true});
  assert.equal(read({user:1,kind:"a"}).row,null);
});

test("restricted delta selection preserves mixed residuals and simultaneous join key movement",()=>{
  const source=`relation a(id:int,k:int,v:int,owner:int) key(id);
    relation b(id:int,k:int,v:int,owner:int) key(id);
    join j from a,b on (left.k,right.k),(left.owner,right.owner) where left.v+right.v>=0
      select owner:int=left.owner,code:int=left.v+right.v,b:int=right.id;
    group g from j by owner:int=row.owner,code:int=row.code aggregate n=count(),total=sum(row.b);`;
  const initial={a:[{id:1,k:1,v:1,owner:1},{id:2,k:2,v:2,owner:2}],
    b:[{id:1,k:1,v:2,owner:1},{id:2,k:2,v:1,owner:2}]};
  const e=createNativeRelations(source,{initial,residency:options}),ref=createNativeRelations(source,{initial,residency:{pointMemo:false}});
  const targets=[{owner:1,code:3},{owner:1,code:4}];
  for(const key of targets)warm(e,"g",key);
  ref.query({relation:"g",limit:0});
  let seed=871,rev=0;
  const next=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(let i=0;i<120;i++){
    const changes=Array.from({length:1+next(5)},()=>{
      const relation=next(2)?"a":"b",id=1+next(8);
      return next(5)?up(relation,{id,k:1+next(3),owner:1+next(3),v:next(9)-4}):del(relation,id);
    });
    const req={expectedRevision:rev,changes};
    const result=e.apply(req);ref.apply(req);rev=result.revision;
    assert.equal(result.work.incrementalFallbacks,0);
    for(const key of targets){const q={relation:"g",key},r=e.query(q);assert.deepEqual(r.row,ref.query(q).row);assert.equal(r.work.memoHits,1);}
    assert.equal(e.storageStats().derivedRows,0);
  }
});

test("native extrema preserve exact multiplicities, negative values and immutable large groups",()=>{
  const source=`relation numbers(id:int,bucket:int,v:int) key(id);
    group extrema from numbers by bucket:int=row.bucket aggregate lo=min(row.v),hi=max(row.v);
    group overall from numbers aggregate lo=min(row.v),hi=max(row.v),n=count();`;
  const initial={numbers:Array.from({length:720},(_,id)=>({id,bucket:1,v:id-400}))};
  initial.numbers.push({id:800,bucket:1,v:319},{id:801,bucket:2,v:"900719925474099300000"});
  const e=createNativeRelations(source,{initial,residency:options,resources:false});
  const reference=createNativeRelations(source,{initial,residency:{pointMemo:false},resources:false});
  reference.query({relation:"extrema",limit:0});reference.query({relation:"overall",limit:0});
  const targets=[{relation:"extrema",key:{bucket:1}},{relation:"extrema",key:{bucket:2}},{relation:"overall",key:{}}];
  for(const q of targets)warm(e,q.relation,q.key);
  assert.equal(e.query(targets[0]).row.hi,"319");
  // Both large extrema keep their interleaved value/count lanes in
  // packed pages. Account for at least their 32-bit payloads, but no
  // longer charge the former per-value object estimate.
  const extremaBytes=e.residencyStats().pointMemo.estimatedBytes;
  assert.ok(extremaBytes>=720*2*4*2&&extremaBytes<60000, String(extremaBytes));
  let rev=0;
  const batches=[
    [del("numbers",719)], // same visible max; hidden count must change
    [del("numbers",800)], // now the max really falls
    [up("numbers",{id:0,bucket:2,v:-900}),up("numbers",{id:801,bucket:1,v:"-900719925474099300000"})],
    [del("numbers",801),del("numbers",0)],
    [up("numbers",{id:1000,bucket:2,v:-7})]
  ];
  for(const changes of batches){
    const req={expectedRevision:rev,changes,limit:0};
    const before=e.query(targets[0]).row;
    e.preview(req);assert.deepEqual(e.query(targets[0]).row,before);
    assert.throws(()=>e.apply(req,()=>{throw Error("publication failed");}),/publication failed/);
    assert.deepEqual(e.query(targets[0]).row,before);
    const r=e.apply(req);reference.apply(req);rev=r.revision;
    assert.equal(r.work.incrementalFallbacks,0);
    for(const q of targets){const x=e.query(q);assert.deepEqual(x.row,reference.query(q).row);assert.equal(x.work.memoHits,1);}
  }
  assert.equal(e.storageStats().derivedRows,0);
  const small=createNativeRelations(source,{initial,residency:{pointMemo:{minWork:0,maxBytes:2048}},resources:false});
  for(let i=0;i<3;i++)assert.equal(small.query(targets[0]).row.hi,"319");
  assert.equal(small.residencyStats().pointMemo.managedEntries,0);
  const empty=createNativeRelations(source);
  assert.equal(empty.query(targets[2]).row,null);
  assert.equal(empty.query({relation:"overall"}).total,0);
});

test("post-state action reads use sparse candidate facts and reject before durable publication",()=>{
  const source=`relation a(id:int,k:int,v:int) key(id);
    relation b(id:int,k:int,v:int) key(id);
    join j from a,b on (left.k,right.k) select code:int=left.v+right.v;
    group mixed from j by code:int=row.code aggregate n=count();
    group totals from a by k:int=row.k aggregate s=sum(row.v),hi=max(row.v);
    action move(id:int,k:int,v:int,code:int)
      read item from a(id=arg.id);
      set item(k=arg.k,v=arg.v);
      read next from totals(k=arg.k) after;
      read match from mixed(code=arg.code) after;
      require next.s>=0 else "negative";
      return (sum=next.s,hi=next.hi,n=present.match?match.n:0);
    end;
    action remove(id:int)
      read item from a(id=arg.id);
      require present.item else "missing";
      delete item;
      read next from totals(k=item.k) after;
      return (present=present.next);
    end;`;
  const initial={a:[{id:1,k:1,v:2}],b:[{id:2,k:1,v:3},{id:3,k:2,v:5}]};
  const e=createNativeRelations(source,{initial,residency:options});
  const req=(id,k,v,code)=>({operation:"move",arguments:{id,k,v,code},limit:0});
  const q={relation:"totals",key:{k:2}};
  warm(e,q.relation,q.key);
  assert.deepEqual(e.preview(req(1,2,7,12)).result,{sum:"7",hi:"7",n:"1"});
  assert.equal(e.query(q).row,null);
  assert.equal(e.storageStats().derivedRows,0);
  assert.deepEqual(e.apply(req(1,2,7,12)).result,{sum:"7",hi:"7",n:"1"});
  assert.equal(e.query(q).row.s,"7");
  let published=false;
  assert.throws(()=>e.apply(req(1,2,-8,-3),()=>{published=true;}),/negative/);
  assert.equal(published,false);
  assert.throws(()=>e.apply(req(1,2,10,15),()=>{throw Error("write failed");}),/write failed/);
  assert.equal(e.describe().revision,1);
  assert.equal(e.query(q).row.s,"7");
  assert.deepEqual(e.apply(req(9,2,1,6)).result,{sum:"8",hi:"7",n:"1"});
  assert.deepEqual(e.apply({operation:"remove",arguments:{id:1}}).result,{present:true});
  assert.deepEqual(e.apply({operation:"remove",arguments:{id:9}}).result,{present:false});
  assert.equal(e.query(q).row,null);
  assert.equal(e.storageStats().derivedRows,0);
  assert.throws(()=>createNativeRelations('relation a(id:int,v:int) key(id); action bad() read x from a(id=1) after; set x(v=2); return (); end;'),/mutation after post-state/);
});

test("ordered primary-key buckets serve extrema and joins without retaining a second aggregate",()=>{
  const source=`relation messages(id:int,chat:int) key(id);
    relation chats(id:int) key(id);
    join rows from chats,messages on (left.id,right.chat) select chat:int=left.id;
    group latest from messages by chat:int=row.chat aggregate hi=max(row.id),lo=min(row.id),n=count();
    group counts from rows by chat:int=row.chat aggregate n=count();
    action move(id:int,chat:int)
      read old from messages(id=arg.id);
      require present.old else "missing";
      set old(chat=arg.chat);
      read before from latest(chat=old.chat) after;
      read next from latest(chat=arg.chat) after;
      return (old_count=present.before?before.n:0,new_max=next.hi);
    end;`;
  const initial={messages:Array.from({length:1600},(_,i)=>({id:1600-i,chat:1})),
    chats:[{id:1},{id:2}]};
  const e=createNativeRelations(source,{initial,residency:options,resources:false});
  const r=createNativeRelations(source,{initial,residency:{pointMemo:false},resources:false});
  r.query({relation:"latest",limit:0});r.query({relation:"counts",limit:0});
  const q=chat=>({relation:"latest",key:{chat}});
  // An ordinary join may request the shared index first.
  assert.equal(e.query({relation:"counts",key:{chat:1}}).row.n,"1600");
  assert.equal(e.storageStats().indexes,1);
  const first=e.query(q(1));
  assert.equal(first.row.hi,"1600");assert.equal(first.work.endpointReads,1);
  assert.equal(first.work.groupRows,0);assert.equal(first.work.indexBuilds,0);
  for(let i=0;i<3;i++)assert.equal(e.query(q(1)).row.lo,"1");
  assert.equal(e.residencyStats().pointMemo.managedEntries,0);
  assert.equal(e.storageStats().indexes,1);
  assert.equal(e.query(q(2)).row,null);
  const move={operation:"move",arguments:{id:1600,chat:2},limit:0};
  assert.deepEqual(e.preview(move).result,{old_count:"1599",new_max:"1600"});
  assert.equal(e.query(q(1)).row.hi,"1600");assert.equal(e.query(q(2)).row,null);
  assert.throws(()=>e.apply(move,()=>{throw Error("publication failed");}),/publication failed/);
  assert.equal(e.query(q(1)).row.hi,"1600");assert.equal(e.query(q(2)).row,null);
  assert.deepEqual(e.apply(move).result,r.apply(move).result);
  let revision=1;
  const batches=[
    [{relation:"messages",op:"delete",key:{id:1599}},{relation:"messages",op:"upsert",row:{id:"900719925474099300000",chat:1}}],
    [{relation:"messages",op:"delete",key:{id:1600}},{relation:"messages",op:"upsert",row:{id:-7,chat:2}}],
    [{relation:"messages",op:"delete",key:{id:-7}}],
    [{relation:"messages",op:"upsert",row:{id:1,chat:2}}],
    [{relation:"messages",op:"upsert",row:{id:"900719925474099300000",chat:2}}],
    [{relation:"messages",op:"delete",key:{id:"900719925474099300000"}}]
  ];
  for(const changes of batches){
    const req={expectedRevision:revision,changes,limit:0};
    const x=e.apply(req);r.apply(req);revision=x.revision;
    for(const c of [1,2]){
      const a=e.query(q(c));assert.deepEqual(a.row,r.query(q(c)).row);
      assert.equal(a.work.groupRows,0);assert.equal(a.work.endpointReads,1);
      const count={relation:"counts",key:{chat:c}};
      assert.deepEqual(e.query(count).row,r.query(count).row);
    }
  }
  assert.equal(e.storageStats().derivedRows,0);
  assert.equal(e.storageStats().indexes,1);
  const evicted=createNativeRelations(source,{initial,residency:{...options,maxDemandIndexEntries:0},resources:false});
  assert.equal(evicted.query(q(1)).row.hi,"1600");
  assert.equal(evicted.storageStats().indexes,0);
  evicted.apply({expectedRevision:0,changes:[{relation:"messages",op:"delete",key:{id:1600}}]});
  const next=evicted.query(q(1));assert.equal(next.row.hi,"1599");assert.equal(next.work.indexBuilds,1);
});

test("lexical action comprehensions stage distinct typed mutations atomically",t=>{
  const source=`relation users(id:int,enabled:bool) key(id);
    relation links(group_id:int,user_id:int,score:int) key(group_id,user_id);
    group counts from links by group_id:int=row.group_id aggregate n=count();
    action attach(groups:ints,users:ints,score:int)
      each group_id in arg.groups distinct;
        each user_id in arg.users distinct;
          read member from users(id=local.user_id);
          read link from links(group_id=local.group_id,user_id=local.user_id);
          require local.user_id!=99 else "rejected item";
          set link(score=arg.score) when present.member && member.enabled;
        endeach;
      endeach;
      read result from counts(group_id=1) after;
      return (n=present.result?result.n:0);
    end;
    action duplicates(ids:ints)
      each id in arg.ids;
        read link from links(group_id=1,user_id=local.id);
        set link(score=0);
      endeach;
      return ();
    end;`;
  const initial={users:[{id:1,enabled:true},{id:2,enabled:true},{id:3,enabled:false}]};
  const e=createNativeRelations(source,{initial,residency:options});
  const req={operation:"attach",arguments:{groups:[1,2,1],users:[1,2,2,3,4],score:5},limit:0};
  assert.equal(e.preview(req).result.n,"2");assert.equal(e.query({relation:"links",limit:0}).total,0);
  assert.throws(()=>e.apply({...req,arguments:{...req.arguments,users:[1,99]}}),/rejected item/);
  assert.equal(e.describe().revision,0);
  assert.throws(()=>e.apply(req,()=>{throw Error("publication failed");}),/publication failed/);
  assert.equal(e.query({relation:"links",limit:0}).total,0);
  assert.equal(e.apply(req).result.n,"2");
  assert.equal(e.query({relation:"links",limit:0}).total,4);
  assert.equal(e.apply(req).changed,false);
  assert.throws(()=>e.apply({operation:"duplicates",arguments:{ids:[1,1]}}),/multiple action writes/);
  assert.equal(e.query({relation:"links",key:{group_id:1,user_id:1}}).row.score,"5");
  assert.throws(()=>e.apply({...req,arguments:{...req.arguments,users:[1,"not-int"]}}),/invalid ints/);
  assert.throws(()=>createNativeRelations('relation x(id:int) key(id); action bad(ids:ints) each id in arg.ids; read r from x(id=local.id); endeach; return (id=local.id); end;'),/local.id|unknown/);
  const dir=mkdtempSync(path.join(tmpdir(),"gs-each-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,source,{initial}),b=openNativeRelationsStore(dir,source);
  assert.equal(a.apply(req).result.n,"2");assert.equal(b.query({relation:"links",limit:0}).total,4);
  assert.equal(b.apply(req).changed,false);
});


test("typed collection shares equality indexes, seeks ordered ranges and reconciles staged sets",()=>{
  const source=`relation chats(id:int) key(id);
    relation rows(id:int,chat:int,score:int) key(id);
    relation hidden(id:int,user:int) key(id,user);
    join matches from chats,rows on (left.id,right.chat) select chat:int=left.id;
    group counts from matches by chat:int=row.chat aggregate n=count();
    action page(chat:int,user:int,lo:int,hi:int,desc:bool,limit:int)
      collect ids from rows(chat=arg.chat) as item;
        read mask from hidden(id=item.id,user=arg.user);
        where !present.mask;
        select item.id;
        descending arg.desc;
        lower arg.lo;
        upper arg.hi;
        limit arg.limit;
      endcollect;
      return (ids=local.ids);
    end;
    action top(chat:int,desc:bool,limit:int)
      collect scores from rows(chat=arg.chat) as item;
        where true;
        select item.score;
        descending arg.desc;
        limit arg.limit;
      endcollect;
      return (scores=local.scores);
    end;
    action move(id:int,chat:int,lo:int,hi:int)
      read item from rows(id=arg.id);
      require present.item else "missing";
      set item(chat=arg.chat);
      read changed from rows(id=arg.id) after;
      collect ids from rows(chat=changed.chat) as row;
        where true;
        select row.id;
        lower arg.lo;
        upper arg.hi;
        limit 2;
      endcollect;
      return (ids=local.ids);
    end;
    action reconcile(chat:int,keep:ints)
      collect ids from rows(chat=arg.chat) as row;
        where true;
        select row.id;
      endcollect;
      each id in local.ids distinct except arg.keep;
        read row from rows(id=local.id);
        delete row;
      endeach;
      return ();
    end;`;
  const initial={chats:[{id:1},{id:2}],rows:Array.from({length:2000},(_,i)=>({id:2000-i,chat:1,score:i%13-6})),
    hidden:[{id:1000,user:7},{id:999,user:7}]};
  initial.rows.push({id:"900719925474099300000",chat:2,score:1},{id:-50,chat:2,score:-10});
  const e=createNativeRelations(source,{initial,residency:options,resources:false});
  const req=(operation,args)=>({operation,arguments:args,limit:0});
  const count=e.query({relation:"counts",key:{chat:1}});
  assert.equal(count.row.n,"2000");assert.equal(e.storageStats().indexes,1);
  const query=req("page",{chat:1,user:7,lo:1,hi:1001,desc:true,limit:3});
  const result=e.preview(query);
  assert.deepEqual(result.result.ids,["998","997","996"]);
  assert.equal(result.readWork.collectionCandidates,5);assert.equal(result.readWork.indexBuilds,0);
  assert.equal(result.readWork.orderedCollections,1);assert.equal(e.storageStats().indexes,1);
  const forward=e.preview(req("page",{...query.arguments,desc:false,lo:998,hi:1005}));
  assert.deepEqual(forward.result.ids,["1001","1002","1003"]);
  assert.equal(forward.readWork.collectionCandidates,5);
  assert.deepEqual(e.preview(req("page",{...query.arguments,chat:2,lo:"-100",hi:"900719925474099300001",limit:4})).result.ids,
    ["900719925474099300000","-50"]);
  for(const desc of [false,true])for(const limit of [0,1,17,3000]){
    const reference=initial.rows.filter(r=>r.chat===1).map(r=>r.score).sort((a,b)=>desc?b-a:a-b).slice(0,limit).map(String);
    assert.deepEqual(e.preview(req("top",{chat:1,desc,limit})).result.scores,reference);
  }
  const move=req("move",{id:1000,chat:2,lo:-100,hi:1001});
  assert.deepEqual(e.preview(move).result.ids,["-50","1000"]);
  assert.equal(e.query({relation:"rows",key:{id:1000}}).row.chat,"1");
  assert.throws(()=>e.apply(move,()=>{throw Error("write failed");}),/write failed/);
  assert.equal(e.query({relation:"rows",key:{id:1000}}).row.chat,"1");
  assert.deepEqual(e.apply(move).result.ids,["-50","1000"]);
  assert.equal(e.preview(query).result.ids[0],"998");
  const keep=req("reconcile",{chat:2,keep:[1000,1000]});
  assert.equal(e.preview(keep).counts.rows,2);
  e.apply(keep);
  assert.equal(e.query({relation:"counts",key:{chat:2}}).row.n,"1");
  assert.deepEqual(e.preview(req("page",{...query.arguments,chat:2,user:9,lo:0,hi:2000})).result.ids,["1000"]);
  assert.equal(e.storageStats().derivedRows,0);
  const cold=createNativeRelations(source,{initial,residency:options,resources:false});
  assert.deepEqual(cold.preview(move).result.ids,["-50","1000"]); // candidate has no index
  assert.equal(cold.storageStats().indexes,0);assert.equal(cold.storageStats().derivedRows,0);
  assert.throws(()=>createNativeRelations('relation x(id:int) key(id); action bad() collect ids from x() as item; where true; select item.id; endcollect; return (id=item.id); end;'),/item.id|unknown/);
});


test("multi-partition collections merge disjoint and overlapping buckets without duplicate rows",()=>{
  const source=`relation events(id:int,partition:int,targeted:bool,score:int) key(id);
    action page(ids:ints,extra:int,lo:int,hi:int,desc:bool,limit:int)
      collect selected from events(targeted=false,partition in arg.ids) or (targeted=true,partition=arg.extra) or (id=arg.extra) as item;
        where item.score>=0;
        select item.id;
        descending arg.desc;
        lower arg.lo;
        upper arg.hi;
        limit arg.limit;
      endcollect;
      return (ids=local.selected);
    end;
    action generic(ids:ints)
      collect selected from events(partition in arg.ids) or (targeted=false) as item;
        where true;
        select item.score;
        limit 19;
      endcollect;
      return (scores=local.selected);
    end;`;
  const initial={events:Array.from({length:6000},(_,i)=>({id:i+1,partition:i%53,targeted:i%4===0,score:i%11-5}))};
  const e=createNativeRelations(source,{initial,residency:options,resources:false}),req=(operation,args)=>({operation,arguments:args,limit:0});
  const args={ids:[3,3,9,17],extra:17,lo:1000,hi:5000,desc:false,limit:23};
  for(const desc of [false,true]){
    const input={...args,desc};
    const reference=initial.events.filter(r=>r.id>input.lo&&r.id<input.hi&&r.score>=0&&
      ((!r.targeted&&input.ids.includes(r.partition))||(r.targeted&&r.partition===input.extra)||r.id===input.extra))
      .sort((a,b)=>desc?b.id-a.id:a.id-b.id).slice(0,input.limit).map(r=>String(r.id));
    const result=e.preview(req("page",input));
    assert.deepEqual(result.result.ids,reference);
    assert.equal(result.readWork.collectionPartitions,5);assert.equal(result.readWork.orderedCollections,1);
    assert.ok(result.readWork.collectionCandidates<100);
  }
  assert.equal(e.storageStats().indexes,1);assert.equal(e.storageStats().derivedRows,0);
  const generic=e.preview(req("generic",{ids:[1,2,2]}));
  const reference=initial.events.filter(r=>[1,2].includes(r.partition)||!r.targeted).map(r=>r.score).sort((a,b)=>a-b).slice(0,19).map(String);
  assert.deepEqual(generic.result.scores,reference);
  const empty=e.preview(req("page",{...args,ids:[],extra:999999}));
  assert.deepEqual(empty.result.ids,[]);
  const overlap=e.preview(req("page",{ids:[17,17],extra:18,lo:0,hi:19,desc:false,limit:100}));
  assert.deepEqual(overlap.result.ids,["18"]); // same row from exact and secondary access
  assert.equal(new Set(overlap.result.ids).size,overlap.result.ids.length);
  const changed={relation:"events",op:"upsert",row:{id:1001,partition:3,targeted:false,score:0}};
  e.apply({expectedRevision:0,changes:[changed]});
  assert.equal(e.preview(req("page",args)).result.ids[0],"1001");
  const modelA=e.model.modelHash;
  const reordered=source.replace("events(targeted=false,partition in arg.ids) or (targeted=true,partition=arg.extra) or (id=arg.extra)",
    "events(id=arg.extra) or (partition=arg.extra,targeted=true) or (partition in arg.ids,targeted=false) or (id=arg.extra)");
  assert.equal(createNativeRelations(reordered).model.modelHash,modelA);
});


test("ranked collections and indexed reconciliation retain exact typed order and atomicity",()=>{
  const source=`relation items(id:int,partition:int,rank:int,group:text) key(id);
    relation output(position:int,item_id:int) key(position);
    action page(parts:ints,limit:int)
      collect ids from items(partition in arg.parts) as item;
        where true;
        select item.id;
        order item.group asc,item.rank desc,item.id asc;
        limit arg.limit;
      endcollect;
      each id in local.ids indexed pos;
        read target from output(position=local.pos);
        set target(item_id=local.id);
      endeach;
      return (ids=local.ids);
    end;
    action distinct(ids:ints,excluded:ints)
      each id in arg.ids distinct except arg.excluded indexed pos;
        read target from output(position=local.pos);
        set target(item_id=local.id);
      endeach;
      return ();
    end;
    action move(id:int,rank:int)
      read item from items(id=arg.id);
      set item(rank=arg.rank);
      read updated from items(id=arg.id) after;
      collect ids from items(partition=updated.partition) as row;
        where true;
        select row.id;
        order row.rank desc,row.id desc;
        limit 2;
      endcollect;
      return (ids=local.ids);
    end;`;
  const initial={items:Array.from({length:2000},(_,i)=>({id:i+1,partition:i%5,rank:String(900719925474099300000n+BigInt(i%71)),group:["z","a","b"][i%3]}))};
  const req=(operation,args)=>({operation,arguments:args,limit:0});
  const e=createNativeRelations(source,{initial,residency:options,resources:false});
  const compare=(a,b)=>a.group<b.group?-1:a.group>b.group?1:BigInt(a.rank)>BigInt(b.rank)?-1:BigInt(a.rank)<BigInt(b.rank)?1:a.id-b.id;
  const reference=initial.items.filter(r=>[1,3].includes(r.partition)).sort(compare).slice(0,31).map(r=>String(r.id));
  const query=req("page",{parts:[3,1,3],limit:31});
  assert.deepEqual(e.preview(query).result.ids,reference);
  assert.equal(e.query({relation:"output",limit:0}).total,0);
  assert.throws(()=>e.apply(query,()=>{throw Error("commit failed");}),/commit failed/);
  assert.equal(e.query({relation:"output",limit:0}).total,0);
  assert.deepEqual(e.apply(query).result.ids,reference);
  for(let i=0;i<reference.length;i++)assert.equal(e.query({relation:"output",key:{position:i}}).row.item_id,reference[i]);
  e.apply(req("distinct",{ids:[9,9,8,7,9,8,6],excluded:[8]}));
  assert.deepEqual([0,1,2].map(position=>e.query({relation:"output",key:{position}}).row.item_id),["9","7","6"]);
  const move=req("move",{id:1,rank:"999999999999999999999999999999"});
  assert.equal(e.preview(move).result.ids[0],"1");
  assert.notEqual(e.query({relation:"items",key:{id:1}}).row.rank,move.arguments.rank);
  assert.equal(e.apply(move).result.ids[0],"1");
  assert.equal(e.query({relation:"items",key:{id:1}}).row.rank,move.arguments.rank);
  assert.throws(()=>createNativeRelations('relation x(id:int) key(id); action bad(ids:ints) each id in arg.ids indexed id; read x from x(id=local.id); delete x; endeach; return (); end;'),/duplicate action local|collection index/);
});


test("shared text postings are exact under edits, candidate state, canonical queries and budget reclamation",t=>{
  const source=`relation docs(id:int,chat:int,text:text,file:text,visible:bool) key(id);
    action find(chat:int,q:text)
      collect ids from docs(chat=arg.chat) as item;
        match item.text,item.file contains arg.q folded;
        where item.visible;
        select item.id;
        descending true;
        limit 20;
      endcollect;
      return (ids=local.ids);
    end;
    action synonym(chat:int,q:text)
      collect ids from docs(chat=arg.chat) as entry;
        match entry.file,entry.text,entry.text contains arg.q folded;
        where entry.visible;
        select entry.id;
        descending true;
        limit 20;
      endcollect;
      return (ids=local.ids);
    end;
    action both(chat:int,q:text,term:text)
      collect ids from docs(chat=arg.chat) as item;
        match item.text,item.file contains arg.q folded;
        match item.text contains arg.term;
        where item.visible;
        select item.id;
        descending true;
        limit 20;
      endcollect;
      return (ids=local.ids);
    end;
    action change(id:int,text:text,file:text,q:text)
      read item from docs(id=arg.id);
      require present.item else "missing";
      set item(text=arg.text,file=arg.file);
      read next from docs(id=arg.id) after;
      collect ids from docs(chat=next.chat) as item2;
        match item2.text,item2.file contains arg.q folded;
        where item2.visible;
        select item2.id;
        descending true;
        limit 20;
      endcollect;
      return (ids=local.ids);
    end;
    action exact_after(id:int,text:text)
      read item from docs(id=arg.id);
      set item(text=arg.text);
      read next from docs(id=arg.id) after;
      collect ids from docs(text=next.text) as other;
        where true;
        select other.id;
      endcollect;
      return (ids=local.ids);
    end;`;
  const docs=Array.from({length:1000},(_,i)=>({id:i+1,chat:i%3+1,text:"ordinary log",file:"log.txt",visible:true}));
  Object.assign(docs[0],{text:"Cafe\u0301 \u4e2d\u6587\u6d88\u606f \ud83d\ude80"});
  Object.assign(docs[3],{text:"other",file:"CAF\u00c9.pdf"});
  Object.assign(docs[6],{text:"caf",file:"af\u00e9"}); // grams cross fields, but phrase does not
  Object.assign(docs[9],{text:"CAF\u00c9",visible:false});
  Object.assign(docs[12],{text:"xCaf\u00e9x",file:"ABC"});
  Object.assign(docs[15],{text:"A\ud83d\ude80B"});
  Object.assign(docs[18],{text:"abcXbcd",file:"cde"}); // all query grams without contiguous phrase
  Object.assign(docs[21],{text:"abcde"});
  const fold=s=>s.normalize("NFC").toLowerCase().normalize("NFC");
  const expected=(chat,q,rows=docs,term)=>rows.filter(r=>r.chat===chat&&r.visible&&[r.text,r.file].some(s=>fold(s).includes(fold(q)))&&
    (term===undefined||r.text.includes(term))).sort((a,b)=>b.id-a.id).slice(0,20).map(r=>String(r.id));
  const req=(operation,args)=>({operation,arguments:args,limit:0});
  const e=createNativeRelations(source,{initial:{docs},resources:false,residency:{...options,maxDemandIndexEntries:50000}});
  const q=req("find",{chat:1,q:"CAF\u00c9"});
  const cold=e.preview(q);
  assert.deepEqual(cold.result.ids,expected(1,q.arguments.q));
  assert.equal(cold.readWork.indexBuilds,1);
  assert.ok(cold.readWork.postingCandidates<10);
  const gramCount=rows=>rows.reduce((n,r)=>n+new Set([r.text,r.file].flatMap(s=>{
    const f=fold(s);return Array.from({length:Math.max(0,f.length-2)},(_,i)=>f.slice(i,i+3));
  })).size,0);
  assert.equal(e.storageStats().indexEntries,gramCount(docs));
  assert.equal(e.storageStats().indexes,1);
  const equivalent=e.preview(req("synonym",q.arguments));
  assert.deepEqual(equivalent.result.ids,cold.result.ids);
  assert.equal(equivalent.readWork.indexBuilds,0);
  assert.equal(e.storageStats().indexes,1); // aliases and source order share identity
  for(const needle of ["abcde","\u4e2d\u6587\u6d88","\ud83d\ude80","A\ud83d\ude80B","caf","missing","", "a"])
    assert.deepEqual(e.preview(req("find",{chat:1,q:needle})).result.ids,expected(1,needle));
  assert.deepEqual(e.preview(req("both",{chat:1,q:"CAF\u00c9",term:"x"})).result.ids,expected(1,"CAF\u00c9",docs,"x"));
  const edit=req("change",{id:1,text:"rare new \u03a9",file:"",q:"rare new"});
  assert.deepEqual(e.preview(edit).result.ids,["1"]);
  assert.equal(e.query({relation:"docs",key:{id:1}}).row.text,docs[0].text);
  assert.throws(()=>e.apply(edit,()=>{throw Error("publication failed");}),/publication failed/);
  assert.deepEqual(e.preview(q).result.ids,cold.result.ids);
  assert.deepEqual(e.apply(edit).result.ids,["1"]);docs[0]={...docs[0],text:edit.arguments.text,file:""};
  assert.deepEqual(e.preview(q).result.ids,expected(1,q.arguments.q));
  const exact=req("exact_after",{id:1,text:"new unique equality"});
  assert.deepEqual(e.preview(exact).result.ids,["1"]);
  // A changed row with no changed indexed expressions must not churn postings.
  const changed={...docs[0],visible:false};
  const delta=e.apply({expectedRevision:1,changes:[up("docs",changed)],limit:0});
  assert.equal(delta.work.indexUpdates,0);docs[0]=changed;
  assert.equal(e.preview(req("find",{chat:1,q:"rare new"})).result.ids.length,0);
  for(let i=0;i<80;i++){
    const id=(i*47)%docs.length+1,old=docs[id-1];
    const next={...old,chat:i%3+1,text:i%4===0?"CAF\u00c9":i%4===1?"abcde":"ordinary log",visible:i%5!==0};
    const r=e.apply({expectedRevision:e.describe().revision,changes:[up("docs",next)],limit:0});assert.equal(r.status,"applied");docs[id-1]=next;
    for(const needle of ["CAF\u00c9","abcde","ordinary"])
      assert.deepEqual(e.preview(req("find",{chat:i%3+1,q:needle})).result.ids,expected(i%3+1,needle));
  }
  const tiny=createNativeRelations(source,{initial:{docs},resources:false,residency:{...options,maxDemandIndexEntries:8}});
  const fallback=tiny.preview(q);
  assert.deepEqual(fallback.result.ids,expected(1,q.arguments.q));
  assert.equal(fallback.readWork.postingBuildAborts,2); // neither full index nor this common posting fits
  assert.equal(tiny.storageStats().indexes,0);
  const repeated=tiny.preview(q);
  assert.equal(repeated.readWork.postingBuildAborts??0,0);
  assert.deepEqual(repeated.result.ids,fallback.result.ids);
  const dir=mkdtempSync(path.join(tmpdir(),"gs-text-posting-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,source,{initial:{docs},resources:false,residency:{...options,maxDemandIndexEntries:50000}});
  const b=openNativeRelationsStore(dir,source,{resources:false,residency:{...options,maxDemandIndexEntries:50000}});
  assert.deepEqual(a.preview(q).result.ids,expected(1,q.arguments.q));
  const row={...docs[24],chat:1,text:"CAF\u00c9",file:"",visible:true};
  b.apply({expectedRevision:0,changes:[up("docs",row)],limit:0});docs[24]=row;
  assert.deepEqual(a.preview(q).result.ids,expected(1,q.arguments.q));
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,source,{resources:false,residency:{...options,maxDemandIndexEntries:50000}});
  assert.deepEqual(reopened.preview(q).result.ids,expected(1,q.arguments.q));
  assert.equal(reopened.query({relation:"docs",limit:0}).total,docs.length);
});


test("bounded posting coverage remains exact when replaced, edited or absent",()=>{
  const source=`relation docs(id:int,text:text) key(id);
    action find(q:text)
      collect ids from docs() as row;
        match row.text contains arg.q folded;
        where true;
        select row.id;
      endcollect;
      return(ids=local.ids);
    end;
    action both(a:text,b:text)
      collect ids from docs() as row;
        match row.text contains arg.a folded;
        match row.text contains arg.b folded;
        where true;
        select row.id;
      endcollect;
      return(ids=local.ids);
    end;
    action change(id:int,text:text,q:text)
      read row from docs(id=arg.id);
      set row(text=arg.text);
      read next from docs(id=arg.id) after;
      collect ids from docs() as row2;
        match row2.text contains arg.q folded;
        where true;
        select row2.id;
      endcollect;
      return(ids=local.ids);
    end;`;
  const initial={docs:Array.from({length:200},(_,i)=>({id:i+1,text:i===0?"needle alpha beta":i===1?"needle alpha":"ordinary log"}))};
  const e=createNativeRelations(source,{initial,resources:false,residency:{...options,maxDemandIndexEntries:6}});
  const find=q=>e.preview({operation:"find",arguments:{q},limit:0});
  const a=find("needle alpha");
  assert.deepEqual(a.result.ids,["1","2"]);
  assert.equal(a.readWork.postingPartialBuilds,1);
  assert.equal(e.storageStats().indexes,1);
  assert.ok(e.storageStats().indexEntries<=6);
  assert.equal(find("needle alpha").readWork.indexBuilds,0);
  assert.deepEqual(e.preview({operation:"both",arguments:{a:"needle alpha",b:"beta"}}).result.ids,["1"]);
  const change={operation:"change",arguments:{id:3,text:"needle alpha",q:"needle alpha"},limit:0};
  assert.deepEqual(e.preview(change).result.ids,["1","2","3"]);
  assert.throws(()=>e.apply(change,()=>{throw Error("publication failed");}),/publication failed/);
  assert.deepEqual(find("needle alpha").result.ids,["1","2"]);
  assert.deepEqual(e.apply(change).result.ids,["1","2","3"]);
  assert.deepEqual(find("unseen phrase").result.ids,[]);
  const absent={operation:"change",arguments:{id:4,text:"unseen phrase",q:"unseen phrase"},limit:0};
  assert.deepEqual(e.preview(absent).result.ids,["4"]);
  assert.deepEqual(find("unseen phrase").result.ids,[]);
  assert.deepEqual(e.apply(absent).result.ids,["4"]);
  assert.deepEqual(find("unseen phrase").result.ids,["4"]);
  assert.deepEqual(find("needle alpha").result.ids,["1","2","3"]);
  assert.equal(e.storageStats().indexes,1);
  assert.ok(e.storageStats().indexEntries<=6);
});


test("lexical rank uses one revision's corpus statistics, including hidden and staged rows",t=>{
  const source=`relation docs(id:int,chat:int,text:text,file:text,visible:bool) key(id);
    action find(q:text,mode:text)
      collect ids from docs(chat=1) as item;
        search item.text names item.file for arg.q mode arg.mode;
        where item.visible;
        select item.id;
        order item.id desc;
        limit 10;
      endcollect;
      return(ids=local.ids);
    end;
    action other(q:text)
      collect ids from docs(chat=1) as row;
        search row.text names row.file for arg.q;
        where row.visible;
        select row.id;
        order row.id desc;
        limit 10;
      endcollect;
      return(ids=local.ids);
    end;
    action edit(id:int,text:text,q:text)
      read item from docs(id=arg.id);
      set item(text=arg.text);
      read edited from docs(id=arg.id) after;
      collect ids from docs(chat=1) as row;
        search row.text names row.file for arg.q;
        where row.visible;
        select row.id;
        order row.id desc;
        limit 10;
      endcollect;
      return(ids=local.ids);
    end;`;
  const docs=Array.from({length:600},(_,i)=>({id:i+1,chat:i%3===0?2:1,text:"ordinary filler "+i,file:"log.txt",visible:true}));
  Object.assign(docs[0],{chat:1,text:"running in the park"});
  Object.assign(docs[1],{chat:1,text:"run run"});
  Object.assign(docs[2],{chat:1,text:"go",file:"run.pdf"});
  Object.assign(docs[3],{chat:1,text:"the quick brown fox"});
  Object.assign(docs[4],{chat:1,text:"quick fox brown"});
  Object.assign(docs[5],{chat:1,text:"run run run",visible:false});
  Object.assign(docs[6],{chat:2,text:"run run run"});
  Object.assign(docs[7],{chat:1,text:"\u041d\u0430 \u0434\u0430\u0447\u0435"});
  const initial={docs},req=(operation,args)=>({operation,arguments:args,limit:0});
  const budgets=[20000,40,0],engines=budgets.map(maxDemandIndexEntries=>createNativeRelations(source,{initial,resources:false,residency:{...options,maxDemandIndexEntries}}));
  const queries=["run","running","run run","\"quick brown\"","quick brown","missing","", "!", "\u0434\u0430\u0447\u0430"];
  const find=q=>req("find",{q,mode:"words"});
  function compare(q){const got=engines.map(e=>e.preview(find(q)).result.ids);assert.deepEqual(got[0],got[2]);assert.deepEqual(got[1],got[2]);return got[0];}
  assert.deepEqual(compare("run"),["3","2","1"]);
  assert.deepEqual(compare("\"quick brown\""),["4"]);
  assert.deepEqual(compare("quick brown"),["5","4"]);
  assert.deepEqual(compare("\u0434\u0430\u0447\u0430"),["8"]);
  assert.deepEqual(compare("!"),[]);
  const full=engines[0],partial=engines[1];
  const before=compare("run");
  assert.equal(full.preview(req("other",{q:"run"})).readWork.indexBuilds,0);
  assert.equal(partial.preview(find("run")).readWork.indexBuilds,0);
  assert.ok(partial.storageStats().indexEntries<=40);
  assert.equal(full.storageStats().derivedRows,0);
  const edit=req("edit",{id:1,text:"run run run run run",q:"run"});
  const expected=engines[2].preview(edit).result.ids;
  for(const e of engines){
    assert.deepEqual(e.preview(edit).result.ids,expected);
    assert.throws(()=>e.apply(edit,()=>{throw Error("durable failure");}),/durable failure/);
    assert.equal(e.describe().revision,0);
    assert.deepEqual(e.preview(find("run")).result.ids,before);
    assert.deepEqual(e.apply(edit).result.ids,expected);
  }
  compare("run");
  // Length changes can affect BM25 even when the token set is unchanged.
  const old=docs[6],hidden={...old,text:"run ".repeat(300)};
  for(const e of engines)e.apply({expectedRevision:1,changes:[up("docs",hidden)],limit:0});
  for(const q of queries)compare(q);
  for(let i=0;i<30;i++){
    const id=20+i,r={...docs[id-1],text:i%4===0?"quick brown":i%4===1?"run report run":"ordinary",
      file:i%3===0?"report.pdf":"",chat:i%5===0?2:1,visible:i%7!==0};
    const changes=[up("docs",r)];
    if(i%5===0)changes.push(del("docs",100+i));
    for(const e of engines)e.apply({expectedRevision:e.describe().revision,changes,limit:0});
    for(const q of ["run","report","\"quick brown\""])compare(q);
  }
  const literal=req("find",{q:"running",mode:"literal"});
  assert.notDeepEqual(full.preview(literal).result.ids,full.preview(find("running")).result.ids);
  assert.throws(()=>full.preview(req("find",{q:"run",mode:"invalid"})),/unknown search mode/);
  const dir=mkdtempSync(path.join(tmpdir(),"gs-lexical-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,source,{initial,resources:false,residency:{...options,maxDemandIndexEntries:40}});
  const b=openNativeRelationsStore(dir,source,{resources:false,residency:{...options,maxDemandIndexEntries:40}});
  assert.deepEqual(a.preview(find("run")).result.ids,before);
  const changed=b.apply(edit);
  assert.deepEqual(changed.result.ids,expected);
  assert.deepEqual(a.preview(find("run")).result.ids,expected);
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,source,{resources:false,residency:{...options,maxDemandIndexEntries:40}});
  assert.deepEqual(reopened.preview(find("run")).result.ids,expected);
});

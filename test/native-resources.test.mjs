import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {createNativeRelations} from "../src/native-relations.mjs";
import {compileNative} from "../src/native-language.mjs";
import {createNativeVerifier,verifyNativeCertificate} from "../src/native-proof.mjs";
import {openNativeProofCache} from "../src/native-proof-cache.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const model="relation facts(id:int,k:int,v:int) key(id); group sums from facts by k:int=row.k aggregate s=sum(row.v);";
const initial={facts:Array.from({length:400},(_,id)=>({id,k:id%4,v:1}))};
const q={relation:"sums",key:{k:1}};
const source="fn f(x:int,y:int) -> int requires x <= y && y <= 10 ensures result <= 10 = x;";
function warm(e){e.query(q);e.query(q);assert.equal(e.query(q).work.memoHits,1);}
const change={expectedRevision:0,changes:[{relation:"facts",op:"upsert",row:{id:1,k:1,v:7}}]};

test("one shared pool reclaims independent relation sessions without losing facts or hot aggregates",()=>{
  const pool=createNativeResourcePool({maxBytes:1024*1024});
  const a=createNativeRelations(model,{initial,resources:pool}),b=createNativeRelations(model,{initial,resources:pool});
  warm(a);warm(b);
  const before=pool.stats();
  assert.equal(before.kinds["relation-index"].clients,2);
  assert.ok(before.estimatedBytes>100000);
  const one=b.residencyStats().resourceBytes;
  const pressure=pool.setBudget(one+4096);
  assert.ok(pressure.estimatedBytes<=pressure.maxBytes);
  assert.equal(a.storageStats().indexes,0);
  assert.equal(b.storageStats().indexes,1);
  assert.equal(a.query(q).work.memoHits,1);
  assert.equal(a.storageStats().baseRows,400);
  const zero=pool.setBudget(0);
  assert.equal(zero.estimatedBytes,0);
  assert.equal(a.storageStats().indexes,0);
  assert.equal(b.storageStats().indexes,0);
  a.apply(change);
  assert.equal(a.query(q).row.s,"106");
  assert.equal(b.query(q).row.s,"100");
  assert.equal(pool.stats().estimatedBytes,0);
});

test("resource pressure during publication cannot remove a staged index",()=>{
  const pool=createNativeResourcePool({maxBytes:1024*1024});
  const e=createNativeRelations(model,{initial,resources:pool});
  warm(e);
  e.apply(change,()=>{
    const stats=pool.setBudget(0);
    assert.ok(stats.pinnedBytes>0);
    assert.equal(e.storageStats().indexes,1);
    assert.ok(stats.overBudgetBytes>0);
  });
  assert.equal(pool.stats().estimatedBytes,0);
  assert.equal(e.query(q).row.s,"106");
  assert.equal(e.storageStats().baseRows,400);
});

test("required indexes of explicitly activated views survive pressure",()=>{
  const pool=createNativeResourcePool({maxBytes:0});
  const e=createNativeRelations("relation a(id:int,k:int) key(id); relation b(id:int,k:int) key(id); join j from a,b on (left.k,right.k) select k:int=left.k;",
    {resources:pool,initial:{a:[{id:1,k:2}],b:[{id:1,k:2}]}});
  e.query({relation:"j",limit:0});
  assert.equal(e.storageStats().indexes,2);
  assert.equal(e.residencyStats().demandIndexes.pinnedIndexes,2);
  assert.equal(pool.stats().estimatedBytes,0);
  e.apply({expectedRevision:0,changes:[{relation:"a",op:"upsert",row:{id:1,k:3}}]});
  assert.equal(e.query({relation:"j",key:{left_id:1,right_id:1}}).row,null);
});

test("proof and relation caches share accounting; reclamation preserves authenticated disk evidence",async t=>{
  const directory=mkdtempSync(path.join(tmpdir(),"gs-shared-resources-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const resources=createNativeResourcePool({maxBytes:1024*1024}),program=compileNative(source);
  const verifier=await createNativeVerifier({solver:"native",proofCacheDir:directory,resources});
  const e=createNativeRelations(model,{initial,resources});
  let disk;
  try{
    const report=await verifier.checkProgram(program);
    assert.equal(report.status,"proven");
    const first=await verifier.certificate(program,"f");
    assert.equal(first.status,"available");
    disk=openNativeProofCache(directory,{resources});
    disk.stats();warm(e);
    const snapshot=()=>Object.fromEntries(readdirSync(directory).sort().map(n=>[n,readFileSync(path.join(directory,n)).toString("base64")]));
    const files=snapshot(),before=resources.stats();
    for(const kind of ["proof-evidence","proof-pack-decode","relation-index","relation-result"])assert.ok(before.kinds[kind].estimatedBytes>0,kind);
    const after=resources.setBudget(0);
    assert.equal(after.estimatedBytes,0);assert.equal(after.reclaimErrors,0);
    assert.equal(verifier.resourceStats().evidenceBytes,0);
    assert.deepEqual(snapshot(),files);
    const cert=await verifier.certificate(program,"f");
    assert.deepEqual(cert,first);
    assert.equal(verifyNativeCertificate(program,"f",cert.certificate).status,"verified");
    const reused=await verifier.checkProgram(program);
    assert.equal(reused.checked,0);assert.equal(reused.persistent.hits,1);
    assert.equal(resources.stats().estimatedBytes,0);
    assert.equal(e.query(q).row.s,"100");
    assert.deepEqual(snapshot(),files);
    disk.close();disk=undefined;
  }finally{disk?.close();await verifier.close();}
});

test("active proof pack read passes remain pinned until completion",async t=>{
  const directory=mkdtempSync(path.join(tmpdir(),"gs-pinned-packs-"));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const resources=createNativeResourcePool({maxBytes:1024*1024});
  const verifier=await createNativeVerifier({solver:"native",proofCacheDir:directory,resources});
  let disk;
  try{
    const report=await verifier.checkProgram(compileNative(source)),key=report.functions[0].proofHash;
    disk=openNativeProofCache(directory,{resources});
    disk.beginRead();
    const first=disk.read(key);assert.equal(first.status,"hit");
    const pressure=resources.setBudget(0);
    assert.ok(pressure.kinds["proof-pack-decode"].pinnedBytes>0);
    assert.deepEqual(disk.read(key),first);
    disk.endRead();
    assert.equal(resources.stats().estimatedBytes,0);
    assert.deepEqual(disk.read(key),first);
    assert.equal(resources.stats().estimatedBytes,0);
  }finally{disk?.close();await verifier.close();}
});


test("the shared pool prefers rebuilding indexes to losing compact reusable proof and point results",async()=>{
  const resources=createNativeResourcePool({maxBytes:1024*1024});
  const a=createNativeRelations(model,{initial,resources}),b=createNativeRelations(model,{initial,resources});
  warm(a);warm(b);
  const verifier=await createNativeVerifier({solver:"native",resources});
  const program=compileNative(source);
  try{
    assert.equal((await verifier.checkProgram(program)).status,"proven");
    const before=resources.stats();
    const index=before.kinds["relation-index"].estimatedBytes/2;
    const small=before.estimatedBytes-before.kinds["relation-index"].estimatedBytes;
    const pressure=resources.setBudget(index+small);
    assert.ok(pressure.estimatedBytes<=pressure.maxBytes);
    assert.equal(a.storageStats().indexes+b.storageStats().indexes,1);
    assert.equal(a.query(q).work.memoHits,1);
    assert.equal(b.query(q).work.memoHits,1);
    const checked=await verifier.checkProgram(program);
    assert.equal(checked.checked,0);assert.equal(checked.reused,1);
  }finally{await verifier.close();}
});

test("existing edit-session diagnostics can expose the shared resource account without changing revision",async()=>{
  const resources=createNativeResourcePool({maxBytes:1024*1024});
  const session=await createNativeEditSession({source,resources});
  try{
    const ordinary=await session.status({limit:0});
    assert.equal(ordinary.resources,undefined);
    const full=await session.status({limit:0,includeResources:true});
    assert.equal(full.revision,ordinary.revision);
    assert.ok(full.resources.evidenceBytes>0);
    assert.equal(full.resources.resources.kinds["proof-evidence"].clients,1);
  }finally{await session.close();}
  assert.equal(resources.stats().estimatedBytes,0);
});

test("measured savings protect useful resources against cold scans, independently of recency",()=>{
  function experiment(policy){
    const pool=createNativeResourcePool({maxBytes:128,policy,halfLife:32}),live=new Map();
    function resource(name,cost){
      const c=pool.register("measured-test",()=>{live.delete(name);return 0;},{retainHistory:true,atomic:true});
      return ()=>{
        c.begin();
        if(!live.has(name)){c.reserve(64);live.set(name,true);}
        c.observe(cost);c.end();
      };
    }
    const a=resource("hot-a",50000),b=resource("hot-b",40000);
    for(let i=0;i<8;i++){a();b();}
    for(let i=0;i<12;i++)resource("scan-"+i,50)();
    return {live:[...live.keys()].sort(),stats:pool.stats()};
  }
  const adaptive=experiment("adaptive"),lru=experiment("lru");
  assert.deepEqual(adaptive.live,["hot-a","hot-b"]);
  assert.deepEqual(lru.live,["scan-10","scan-11"]);
  assert.equal(adaptive.stats.estimatedBytes,128);
  assert.equal(adaptive.stats.peakAccountedBytes,192);
  assert.equal(adaptive.stats.kinds["measured-test"].measuredClients,2);
  assert.ok(adaptive.stats.evictedUtilityNs<lru.stats.evictedUtilityNs);
});
test("oversize temporary arenas do not evict useful smaller caches outside a scoped budget",()=>{
  for(const policy of ["adaptive","lru"]){
    const pool=createNativeResourcePool({maxBytes:128,policy});
    let smallLive=true,bigLive=false;
    const small=pool.register("small",()=>{smallLive=false;return 0;},{atomic:true});
    const large=pool.register("large",()=>{bigLive=false;return 0;},{atomic:true});
    small.update(128);small.observe(100);
    large.begin();large.reserve(256);bigLive=true;large.observe(1e6);
    assert.equal(pool.stats().pinnedBytes,256);
    assert.equal(smallLive,true);
    large.end();assert.equal(smallLive,true);assert.equal(bigLive,false);
    assert.equal(pool.stats().estimatedBytes,128);
    pool.withBudget(128,()=>{
      large.begin();large.reserve(256);bigLive=true;
      assert.equal(smallLive,false);
      assert.equal(pool.stats().overBudgetBytes,128);
      large.end();assert.equal(bigLive,false);
    });
    assert.equal(pool.stats().estimatedBytes,0);
  }
});
test("measured utility ages out, and explicit priority and pins remain authoritative",()=>{
  const pool=createNativeResourcePool({maxBytes:64,halfLife:4});
  let oldLive=true,newLive=false;
  const old=pool.register("old",()=>{oldLive=false;return 0;},{retainHistory:true,atomic:true});
  const fresh=pool.register("fresh",()=>{newLive=false;return 0;},{retainHistory:true,atomic:true});
  old.update(64);old.observe(10000);
  for(let i=0;i<30;i++){fresh.begin();fresh.reserve(64);newLive=true;fresh.observe(100);fresh.end();}
  assert.equal(oldLive,false);assert.equal(newLive,true);
  const protectedResource=pool.register("protected",()=>0,{priority:2});
  protectedResource.begin();protectedResource.reserve(64);protectedResource.end();
  assert.equal(newLive,false);assert.equal(pool.stats().estimatedBytes,64);
  protectedResource.begin();pool.setBudget(0);assert.equal(pool.stats().pinnedBytes,64);
  protectedResource.end();assert.equal(pool.stats().estimatedBytes,0);
  assert.throws(()=>createNativeResourcePool({policy:"invalid"}),/policy/);
  assert.throws(()=>fresh.observe(-1),/benefit/);
  assert.throws(()=>fresh.reserve(1),/pin/);
});

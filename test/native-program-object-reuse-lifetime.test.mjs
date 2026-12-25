import test from "node:test";
import assert from "node:assert/strict";
import fs,{mkdtempSync,rmSync,readFileSync,writeFileSync,statSync,utimesSync} from "node:fs";
import {syncBuiltinESMExports} from "node:module";
import path from "node:path";
import {tmpdir} from "node:os";
import {createMemoryReplayCache} from "../src/native-memory-fragments.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph,admitNativeObject} from "../src/native-program-codec.mjs";
import {hashObject} from "../src/snapshot.mjs";
const opts={backend:"native",indexCheckpoints:false,autoCompact:false};
const source=k=>Array.from({length:48},(_,i)=>{
  let body="x";for(let j=0;j<8;j++)body=`(${body}+${100+i*32+j+k})`;
  return `fn f${i}(x:int)->int ensures result>=x = ${body};`;
}).join("\n");
const semantic=({storageRead,...r})=>r;
function setup(t,extra={}){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-object-lifetime-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const pool=createNativeResourcePool({maxBytes:1024*1024});
  const store=openNativeStore(dir,{...opts,resources:pool,...extra});
  t.after(()=>store.close());
  store.initialize(compileNative(source(1),{schema:nativeGraphSchema}));
  return {dir,store,pool};
}
const file=(dir,n=0)=>path.join(dir,"commits",String(n).padStart(16,"0")+".json");

test("an in-demand source change rejects the whole response and drops speculative residency",t=>{
  const {dir,store,pool}=setup(t),f=file(dir),original=readFileSync(f);
  const before=store.context({names:["f17"]}),saved=fs.statSync;
  let checked=0;
  // Deterministic race: mutate exactly at the post-demand source fence,
  // not with timing sleeps. This test runs in its own Node test process.
  fs.statSync=function(p,...args){
    if(String(p)===f&&args[0]?.bigint&&++checked===2){
      const altered=Buffer.from(original);altered[0]^=1;writeFileSync(f,altered);
    }
    return saved.call(this,p,...args);
  };
  syncBuiltinESMExports();
  try{assert.throws(()=>store.context({names:["f17"]}));}
  finally{fs.statSync=saved;syncBuiltinESMExports();writeFileSync(f,original);}
  assert.equal(checked,3);assert.equal(pool.stats().estimatedBytes,0);
  const recovered=store.context({names:["f17"]});
  assert.deepEqual(semantic(recovered),semantic(before));assert.ok(recovered.storageRead.programPageReads>0);
});

test("byte-identical rewrite with restored mtime still invalidates physical provenance",t=>{
  const {dir,store}=setup(t),f=file(dir),a=store.context({names:["f17"]});
  const old=statSync(f),bytes=readFileSync(f);writeFileSync(f,bytes);utimesSync(f,old.atime,old.mtime);
  const b=store.context({names:["f17"]});
  assert.deepEqual(semantic(a),semantic(b));assert.ok(b.storageRead.programSourceInvalidations>0);
  assert.ok(b.storageRead.programPageReads>0);
});

test("physical compaction changes neither historical roots nor warm-context ownership",t=>{
  const {dir,store}=setup(t,{objectPages:false});
  const p=compileNative(source(2),{schema:nativeGraphSchema});
  for(let revision=0;revision<33;revision++)store.commit(revision,p);
  const before=store.context({revision:1,names:["f17"]});
  const originalStat=statSync(file(dir,1),{bigint:true});
  store.compact();
  const after=store.context({revision:1,names:["f17"]});
  assert.deepEqual(semantic(after),semantic(before));
  assert.notEqual(statSync(file(dir,1),{bigint:true}).ino,originalStat.ino);
  assert.ok(after.storageRead.programSourceInvalidations>0);
  assert.deepEqual(exportNativeProgramGraph(store.checkout(1).program),exportNativeProgramGraph(p));
});

test("retained legacy objects do not conceal a corrupted owned source",t=>{
  const {dir,store}=setup(t,{objectPages:false});
  store.context({names:["f17"]});
  const f=file(dir),entry=JSON.parse(readFileSync(f,"utf8"));
  entry.payload.objects[0][1].type="untrusted";writeFileSync(f,JSON.stringify(entry));
  assert.throws(()=>store.context({names:["f17"]}),/checksum|fingerprint/);
});

test("independent stores compete in the existing resource pool and close independently",t=>{
  const a=setup(t),b=setup(t,{resources:a.pool});
  const selected={names:["f17"]};a.store.context(selected);b.store.context(selected);
  assert.equal(a.pool.stats().kinds["program-replay"].clients,2);
  const bytes=a.pool.stats().estimatedBytes;assert.ok(bytes>0);
  a.pool.setBudget(Math.floor(bytes/2));assert.ok(a.pool.stats().estimatedBytes<=Math.floor(bytes/2));
  assert.equal(a.store.context(selected).semanticHash,b.store.context(selected).semanticHash);
  a.store.close();assert.equal(a.pool.stats().kinds["program-replay"].clients,1);
  b.store.close();assert.equal(a.pool.stats().estimatedBytes,0);
});

test("versioned replay cache matches an independent bounded LRU model",()=>{
  const cache=createMemoryReplayCache(151),model=new Map();let used=0,seed=0x9e3779b9,actualReads=0,expectedReads=0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
  function trim(target){while(used>target&&model.size){const k=model.keys().next().value;used-=model.get(k).size;model.delete(k);}}
  for(let n=0;n<2000;n++){
    const r=random();
    if(r%19===0){cache.clear();model.clear();used=0;continue;}
    if(r%11===0){const target=random()%152;assert.equal(cache.trim(target),(trim(target),used));continue;}
    const key=random()%23,version=String(random()%4),payload={n:key,data:"x".repeat(random()%40)},size=Buffer.byteLength(JSON.stringify(payload));
    let old=model.get(key);
    if(old&&old.version!==version){used-=old.size;model.delete(key);old=undefined;}
    if(old){model.delete(key);model.set(key,old);}
    else{expectedReads++;trim(151-size);model.set(key,{payload,size,version});used+=size;}
    const result=cache.loadProgram(key,k=>{actualReads++;return {revision:k,payload};},version);
    assert.deepEqual(result,model.get(key).payload);assert.equal(actualReads,expectedReads);
    assert.equal(cache.stats().cacheBytes,used);
  }
});

test("private admission receipts cannot bless mutated, shallow frozen or hash-mismatched data",()=>{
  const value={kind:"expression",op:"add",type:"int",children:["a".repeat(64),"b".repeat(64)]};
  const h=hashObject(value),owned=admitNativeObject(h,value);
  assert.notEqual(owned,value);assert.equal(admitNativeObject(h,owned),owned);
  value.children[0]="c".repeat(64);
  assert.throws(()=>admitNativeObject(h,Object.freeze(value)),/fingerprint/);
  assert.throws(()=>admitNativeObject("d".repeat(64),owned),/fingerprint/);
  assert.throws(()=>{owned.children[0]="c".repeat(64);},TypeError);
  const invalid={kind:"expression",op:"literal",type:"int",value:"1",args:[]};
  const invalidHash=hashObject(invalid);
  for(let i=0;i<2;i++)assert.throws(()=>admitNativeObject(invalidHash,invalid),/stored expression children/);
});

test("malformed request cannot poison later cache ownership or publish partial context",t=>{
  const {store,pool}=setup(t),a=store.context({names:["f17"]});
  assert.throws(()=>store.context({indices:[99999]}),/unknown function/);
  assert.equal(pool.stats().estimatedBytes,0);
  const b=store.context({names:["f17"]});assert.deepEqual(semantic(a),semantic(b));
  assert.ok(b.storageRead.programPageReads>0);
  store.close();assert.throws(()=>store.context(),/closed/);
});

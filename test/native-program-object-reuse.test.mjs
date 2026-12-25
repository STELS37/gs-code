import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,statSync,utimesSync,renameSync,unlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,createNativeObjectReader} from "../src/native-program-codec.mjs";
import {createMemoryReplayCache} from "../src/native-memory-fragments.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {hashObject} from "../src/snapshot.mjs";

const kind="program-replay",options={backend:"native",indexCheckpoints:false,autoCompact:false};
const semantic=({storageRead,...result})=>result;
const file=(dir,n=0)=>path.join(dir,"commits",String(n).padStart(16,"0")+".json");
function program(count=48,step=1){
  return compileNative(Array.from({length:count},(_,i)=>{
    let body="x";for(let j=0;j<8;j++)body=`(${body}+${100+i*32+j+step})`;
    return `fn f${i}(x:int)->int requires x>=0 ensures result>=x = ${body};`;
  }).join("\n"),{schema:nativeGraphSchema});
}
function fixture(t,opts={},p=program()){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-program-reuse-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const resources=createNativeResourcePool({maxBytes:8*1024*1024});
  const store=openNativeStore(dir,{...options,resources,...opts});
  t.after(()=>store.close());store.initialize(p);
  return {dir,store,resources,p};
}

test("repeat real-store context reuses authenticated pages, not public response objects",t=>{
  const {store}=fixture(t),selection={names:["f17"]};
  const cold=store.context(selection),warm=store.context(selection);
  assert.ok(cold.storageRead.programPageReads>0);
  assert.equal(warm.storageRead.programPageReads,0);
  assert.ok(warm.storageRead.programPageHits>0);
  assert.deepEqual(semantic(cold),semantic(warm));
  warm.functions[0].name="mutated";warm.graph.nodes.length=0;
  assert.deepEqual(semantic(store.context(selection)),semantic(cold));
});

test("legacy packs share the same bounded lifetime and retain exact results",t=>{
  const {store}=fixture(t,{objectPages:false},program(6));
  const a=store.context({names:["f3"]}),b=store.context({names:["f3"]});
  assert.equal(a.storageRead.programReads,1);assert.equal(b.storageRead.programReads,0);
  assert.ok(b.storageRead.programCacheHits>0);assert.deepEqual(semantic(a),semantic(b));
});

test("program source versions invalidate both pages and legacy absence markers",()=>{
  const cache=createMemoryReplayCache(1000);let reads=0;
  const read=()=>{reads++;return {start:0,objects:[],rawBytes:20,storedBytes:10};};
  const a=cache.loadProgramPage(0,0,read,"a");
  assert.equal(cache.loadProgramPage(0,0,read,"a"),a);assert.equal(reads,1);
  assert.notEqual(cache.loadProgramPage(0,0,read,"b"),a);assert.equal(reads,2);
  assert.equal(cache.loadProgramPage(1,0,()=>null,"a"),null);
  assert.notEqual(cache.loadProgramPage(1,0,read,"b"),null);
  assert.equal(cache.stats().programSourceInvalidations,2);
  const before=cache.stats();cache.loadProgramPage(0,0,read,"b");
  assert.equal(cache.stats(before).programPageReads,0);
  assert.equal(cache.stats(before).programPageHits,1);
  assert.equal(cache.trim(0),0);assert.equal(cache.stats().cacheBytes,0);
});

test("replay cache validates capacities and bypasses oversize values",()=>{
  for(const cap of [-1,NaN,Infinity,1.5])assert.throws(()=>createMemoryReplayCache(cap),/capacity/);
  const cache=createMemoryReplayCache(0);let reads=0;
  const read=n=>{reads++;return {revision:n,payload:{value:1}};};
  cache.loadProgram(0,read,"a");cache.loadProgram(0,read,"a");
  assert.equal(reads,2);assert.equal(cache.stats().cacheBytes,0);
});

test("shared resource pressure releases cache pages but not authoritative programs",t=>{
  const {store,resources,p}=fixture(t);
  const cold=store.context({names:["f17"]});
  assert.ok(resources.stats().kinds[kind]?.estimatedBytes>0||resources.stats().estimatedBytes>0);
  assert.equal(store.context({names:["f17"]}).storageRead.programPageReads,0);
  resources.setBudget(0);assert.equal(resources.stats().estimatedBytes,0);
  const evicted=store.context({names:["f17"]});
  assert.ok(evicted.storageRead.programPageReads>0);
  assert.deepEqual(semantic(evicted),semantic(cold));
  assert.equal(store.head().program.semanticHash,p.semanticHash);
  assert.equal(resources.stats().estimatedBytes,0);
  store.close();assert.equal(resources.stats().kinds[kind]?.clients??0,0);
});

test("zero local budget disables retention without changing semantic context",t=>{
  const {store,resources}=fixture(t,{programCacheBytes:0});
  const a=store.context({names:["f17"]}),b=store.context({names:["f17"]});
  assert.ok(a.storageRead.programPageReads>0&&b.storageRead.programPageReads>0);
  assert.equal(b.storageRead.cacheBytes,0);assert.equal(resources.stats().estimatedBytes,0);
  assert.deepEqual(semantic(a),semantic(b));
});

test("historical membership and stale-head checks precede retained object access",t=>{
  const {dir,store}=fixture(t),old=store.context({names:["f17"]});
  const writer=openNativeStore(dir,options);
  try{writer.commit(0,program(49,2));}finally{writer.close();}
  const current=store.context({names:["f48"]});assert.equal(current.revision,1);
  const historical=store.context({revision:0,names:["f17"]});
  assert.deepEqual({...semantic(historical),headRevision:0},semantic(old));
  assert.throws(()=>store.context({revision:0,names:["f48"]}),/unknown function/);
  assert.throws(()=>store.context({expectedRevision:0,names:["f17"]}),/Stale/);
});

for(const change of ["same-size-restored-mtime","replacement-inode","missing-slot"])
  test(`retained context does not conceal ${change}`,t=>{
    const {dir,store}=fixture(t),selection={names:["f17"]};
    store.context(selection);assert.equal(store.context(selection).storageRead.programPageReads,0);
    const f=file(dir),original=readFileSync(f),s=statSync(f);
    if(change==="missing-slot")unlinkSync(f);
    else{
      const damaged=Buffer.from(original);damaged.fill(0,0,Math.min(16,damaged.length));
      if(change==="replacement-inode"){writeFileSync(f+".replacement",damaged);renameSync(f+".replacement",f);}
      else{writeFileSync(f,damaged);utimesSync(f,s.atime,s.mtime);}
    }
    assert.throws(()=>store.context(selection));
  });

test("authenticated owned values can be reused across readers, borrowed values cannot",()=>{
  const borrowed={kind:"expression",op:"literal",type:"int",value:"7"},hash=hashObject(borrowed);
  const reader=createNativeObjectReader(()=>borrowed),owned=reader.get(hash,"expression");
  assert.equal(createNativeObjectReader(()=>owned).get(hash,"expression"),owned);
  assert.throws(()=>createNativeObjectReader(()=>owned).get("0".repeat(64),"expression"),/fingerprint mismatch/);
  assert.throws(()=>createNativeObjectReader(()=>owned).get(hash,"function"),/kind mismatch/);
  borrowed.value="8";
  assert.equal(owned.value,"7");
  assert.throws(()=>createNativeObjectReader(()=>borrowed).get(hash,"expression"),/fingerprint mismatch/);
});

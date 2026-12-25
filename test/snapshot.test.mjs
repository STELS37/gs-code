import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {canonical,digest,hashObject,jsonChunks,createSnapshot,createSnapshotArena,assertSnapshot} from "../src/snapshot.mjs";

test("streamed canonical JSON preserves historical bytes, hash and UTF-16 string boundaries",()=>{
  const value={
    z:[0,-0,NaN,Infinity,-Infinity,undefined,,null,true,false,Symbol("omitted"),()=>0],
    a:{"10":"ten","2":"two","01":1,"4294967295":3,"4294967294":4,undefined:undefined},
    text:"\u0000\n\\\"💡".repeat(100)+"\ud800\udc00\ud800X\udc00",
    nested:[{z:{two:2,one:1},a:[{},[]]},{toJSON:"data"}],
    own:JSON.parse('{"__proto__":{"safe":true},"constructor":"data"}')
  };
  const old=JSON.stringify(canonical(value));
  for(const chunkChars of [16,17,31,64,65536]){
    const chunks=[...jsonChunks(value,{chunkChars})];
    assert.equal(chunks.join(""),old);
    const streamed=createHash("sha256");
    for(const chunk of chunks)streamed.update(chunk);
    assert.equal(streamed.digest("hex"),digest(old));
    assert.equal([...jsonChunks(value,{canonicalOrder:false,space:2,chunkChars})].join(""),JSON.stringify(value,null,2));
  }
  assert.equal(hashObject(value),digest(old));
  const circular={};circular.child=circular;
  assert.throws(()=>hashObject(circular),/Circular/);
  assert.throws(()=>hashObject({x:1n}),TypeError);
});

function graphBody(count=4000){
  const nodes=Array.from({length:count},(_,i)=>({id:"n"+String(i).padStart(5,"0"),
    category:"function",name:"f"+i,file:"a.ts",start:i,end:i+1,line:1,column:i+1,
    ...(i===4?{extra:undefined}:{})}));
  const ports=nodes.map((n,i)=>({id:"p"+i,owner:n.id,kind:"return",name:"result",
    file:"a.ts",start:i,end:i+1,line:1,column:i+1}));
  const flowEdges=ports.slice(1).map((p,i)=>({from:ports[i].id,to:p.id,kind:"value",certainty:"candidate",
    evidence:[{file:"a.ts",start:i,end:i+1,line:1,column:i+1}]}));
  return {schema:"gs-code/graph-v1",producer:{id:"fixture",version:"1"},capabilities:[],inputs:[],
    nodes,edges:[],effects:[],boundaries:[],diagnostics:[],
    flow:{schema:"gs-code/flow-v1",ports,edges:flowEdges,boundaries:[]}};
}
test("resident content-addressed blocks preserve legacy fingerprints and share unchanged records",()=>{
  const arena=createSnapshotArena(),body=graphBody();
  const first=createSnapshot(body,{immutable:true,arena});
  assert.equal(first.snapshotHash,digest(JSON.stringify(canonical(body))));
  assert.equal(arena.stats(first).newRecords,11999);
  assert.ok(Object.isFrozen(first.flow.edges[0].evidence[0]));
  assert.throws(()=>{first.nodes[0].name="bad";},TypeError);
  const next=graphBody();
  next.nodes[700]={...next.nodes[700],name:"changed",start:900,end:901};
  // Add a record before an existing identity boundary to exercise
  // resynchronization rather than fixed-offset block partitioning.
  next.nodes.splice(200,0,{...next.nodes[199],id:"n00199-extra",name:"inserted"});
  const second=createSnapshot(next,{immutable:true,arena});
  const ordinary=createSnapshot(graphBody(),{});
  assert.equal(second.snapshotHash,digest(JSON.stringify(canonical(next))));
  assert.deepEqual(first,ordinary);
  assert.ok(arena.stats(second).reusedRecords>11000,JSON.stringify(arena.stats(second)));
  assert.equal(first.flow.edges[3500],second.flow.edges[3500]);
  assert.equal(first.nodes[3999],second.nodes[4000]);
  assert.notEqual(first.nodes[700],second.nodes[701]);
  assertSnapshot(first);assertSnapshot(second);
  const forged=structuredClone(second);forged.nodes[0].name="tampered";
  assert.throws(()=>assertSnapshot(forged),/fingerprint mismatch/);
  const restored=createSnapshot(graphBody(),{immutable:true,arena});
  assert.equal(restored.snapshotHash,first.snapshotHash);
  assert.equal(restored.nodes[700],first.nodes[700]);
  assert.equal(arena.stats(restored).reusedRecords,11999);
});
test("canonical-equal records with distinct own undefined properties retain their actual data shape",()=>{
  const arena=createSnapshotArena(),body=graphBody(40);
  const first=createSnapshot(body,{immutable:true,arena});
  const next=graphBody(40);
  delete next.nodes[4].extra;
  const second=createSnapshot(next,{immutable:true,arena});
  assert.equal(first.snapshotHash,second.snapshotHash);
  assert.ok(Object.hasOwn(first.nodes[4],"extra"));
  assert.ok(!Object.hasOwn(second.nodes[4],"extra"));
  assert.notEqual(first.nodes[4],second.nodes[4]);
  assertSnapshot(second);
});

test("a streamed canonical array has exactly the ordinary JSON identity and checks its declared extent",()=>{
  const array=[],value={z:"end",payload:{schema:"retained",records:array,links:[["a","b"]]}};
  const records=[{unicode:"😀".repeat(100),nested:[1,undefined,null]},{z:1,a:2},["[]",{}]];
  const expected={...value,payload:{...value.payload,records}};
  assert.equal([...jsonChunks(value,{chunkChars:17,arraySource:{array,length:records.length,values:records}})].join(""),
    JSON.stringify(canonical(expected)));
  for(const length of [records.length-1,records.length+1])
    assert.throws(()=>[...jsonChunks(value,{arraySource:{array,length,values:records}})],/Streamed JSON array/);
  assert.throws(()=>[...jsonChunks(value,{arraySource:{array:[],length:0,values:[]}})],/not found/);
  assert.throws(()=>[...jsonChunks({a:array,b:array},{arraySource:{array,length:0,values:[]}})],/reused/);
  let closed=false;
  function* values(){try{yield "x".repeat(1024);yield "y";}finally{closed=true;}}
  const chunks=jsonChunks(value,{chunkChars:16,arraySource:{array,length:2,values:values()}});
  for(const chunk of chunks){if(chunk.includes("xxx"))break;}
  assert.equal(closed,true);
});

test("canonical fragments retain exact JSON only for already immutable plain data",async()=>{
  const {createCanonicalFragmentCache,hashObject,jsonChunks}=await import("../src/snapshot.mjs");
  const cache=createCanonicalFragmentCache();
  const valid=Object.freeze({z:"𐐀😀\ud800",a:Object.freeze([undefined,NaN,null,-0,Object.freeze({"10":true,"2":false})]),omit:undefined});
  assert.equal(cache.remember(valid),[...jsonChunks(valid)].join(""));
  assert.equal(hashObject({v:valid},{fragmentCache:cache}),hashObject({v:valid}));
  assert.equal([...jsonChunks({v:valid},{fragmentCache:cache,space:2})].join(""),[...jsonChunks({v:valid},{space:2})].join(""));
  const child={value:1},shallow=Object.freeze({child});
  assert.equal(cache.remember(shallow),undefined);
  child.value=2;
  assert.equal(hashObject(shallow,{fragmentCache:cache}),hashObject(shallow));
  assert.equal(Object.isFrozen(child),false);
  let value=1;
  const getter=Object.freeze({get value(){return value;}});
  assert.equal(cache.remember(getter),undefined);
  value=2;
  assert.equal(hashObject(getter,{fragmentCache:cache}),hashObject({value:2}));
  const proxy=new Proxy(Object.freeze({value:1}),{});
  assert.equal(cache.remember(proxy),undefined);
  const cycle={};cycle.self=cycle;Object.freeze(cycle);
  assert.equal(cache.remember(cycle),undefined);
  assert.throws(()=>hashObject(cycle,{fragmentCache:cache}),/Circular JSON/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {createStorageArena,createStorageOwnership} from "../src/native-storage-lifetime.mjs";
import {nativeFunctions as storage} from "../scripts/legacy-archive/generated/native-storage.mjs";

test("GS dynamic ownership releases a shared diamond only after its final edge and reuses the entire extent",t=>{
  const arena=createStorageArena({alignment:8,capacity:128}),graph=createStorageOwnership({arena});
  try{
    const leaf=graph.acquire("leaf",{value:"shared",bytes:64});
    const a=graph.acquire("a",{bytes:16,children:[leaf]}),b=graph.acquire("b",{bytes:16,children:[leaf,leaf]});
    const root=graph.acquire("root",{bytes:16,children:[a,b]});
    assert.deepEqual([leaf.offset,a.offset,b.offset,root.offset],[0,64,80,96]);
    assert.equal(graph.metrics().edges,4);
    const alias=root.retain();leaf.close();a.close();b.close();root.close();
    assert.equal(graph.metrics().liveNodes,4);
    assert.throws(()=>leaf.offset,/released owner/);
    assert.equal(alias.offset,96);
    alias.close();alias.close();
    assert.deepEqual(graph.metrics(),{liveNodes:0,leases:0,edges:0,liveBytes:0,peakBytes:112,created:4,retired:4,arenaBytes:112});
    const all=graph.acquire("fresh",{bytes:112});
    assert.equal(all.offset,0);assert.equal(arena.byteLength,112);
    all.close();
    t.diagnostic(JSON.stringify({payloadBytes:112,sharedEdges:4,allocatedBytes:arena.byteLength,reusedWholeExtent:true}));
  }finally{graph.close();}
});

test("ownership rejects inconsistent identity and failed allocation without changing live edges",()=>{
  const arena=createStorageArena({alignment:4,capacity:32}),g=createStorageOwnership({arena}),other=createStorageOwnership();
  try{
    const a=g.acquire("a",{bytes:24,value:1}),foreign=other.acquire("foreign");
    const before=g.metrics();
    assert.throws(()=>g.acquire("a",{bytes:24,value:2}),/identity differs/);
    assert.throws(()=>g.acquire("b",{bytes:12,children:[a]}),/capacity/);
    assert.throws(()=>g.acquire("c",{children:[foreign]}),/released owner/);
    assert.deepEqual(g.metrics(),before);
    const alias=g.acquire("a",{bytes:24,value:1});
    assert.equal(alias.offset,a.offset);assert.equal(g.metrics().liveNodes,1);
    a.close();assert.equal(alias.value,1);
    g.close();assert.throws(()=>alias.value,/released owner/);
    assert.equal(g.metrics().liveNodes,0);
  }finally{g.close();other.close();}
});

test("iterative cascading release agrees with independent graph reachability for arbitrary immutable DAGs",t=>{
  const g=createStorageOwnership(),nodes=[],handles=[];
  let seed=738937;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  function verify(){
    const reachable=new Set(),queue=handles.filter(h=>h.active).map(h=>h.id);
    while(queue.length){
      const i=queue.pop();if(reachable.has(i))continue;
      reachable.add(i);queue.push(...nodes[i].children);
    }
    assert.deepEqual(new Set(g.values()),reachable);
    assert.equal(g.metrics().liveNodes,reachable.size);
    assert.equal(g.metrics().leases,handles.filter(h=>h.active).length);
    assert.equal(g.metrics().edges,[...reachable].reduce((n,i)=>n+nodes[i].children.length,0));
  }
  try{
    for(let i=0;i<750;i++){
      const live=handles.filter(h=>h.active),chosen=[];
      for(let j=0,n=live.length?random(5):0;j<n;j++)chosen.push(live[random(live.length)]);
      const children=[...new Set(chosen.map(h=>h.id))];
      nodes.push({children});
      handles.push({id:i,active:true,lease:g.acquire(i,{value:i,children:chosen.map(h=>h.lease)})});
      if(i%4===0){
        const entry=handles.filter(h=>h.active)[random(handles.filter(h=>h.active).length)];
        handles.push({id:entry.id,active:true,lease:entry.lease.retain()});
      }
      if(i%3===0&&live.length){const h=live[random(live.length)];h.active=false;h.lease.close();}
      if(i%23===0)verify();
    }
    verify();
    for(const h of handles)if(h.active){h.active=false;h.lease.close();}
    verify();
    // A deep chain is retired iteratively, without using the JS call stack.
    let chain=g.acquire("chain0");
    for(let i=1;i<=20000;i++){const next=g.acquire("chain"+i,{children:[chain]});chain.close();chain=next;}
    assert.equal(g.metrics().liveNodes,20001);chain.close();
    assert.equal(g.metrics().liveNodes,0);
    t.diagnostic(JSON.stringify({randomNodes:750,deepChain:20001,retired:g.metrics().retired}));
  }finally{g.close();}
});

test("immutable graph adoption visits only new nodes and rolls back every temporary owner",t=>{
  const events=[],g=createStorageOwnership({onChange(delta,key,value){events.push([delta,key,value]);}});
  const children=new Map([["leaf",[]],["left",["leaf"]],["right",["leaf"]],["root",["left","right"]],["next",["left","right"]]]);
  let reads=0;
  const describe=key=>{reads++;return {value:key,children:children.get(key)};};
  try{
    const root=g.acquireGraph("root",describe);
    assert.equal(reads,4);assert.equal(g.metrics().liveNodes,4);
    assert.equal(g.metrics().leases,1);assert.equal(g.metrics().edges,4);
    const next=g.acquireGraph("next",describe);
    assert.equal(reads,5);assert.equal(g.metrics().liveNodes,5);
    root.close();assert.equal(g.metrics().liveNodes,4);
    assert.deepEqual(events.filter(e=>e[0]===-1),[[-1,"root","root"]]);
    const same=g.acquireGraph("next",()=>{throw Error("must not describe a live node");});
    next.close();assert.equal(g.metrics().liveNodes,4);
    same.close();assert.equal(g.metrics().liveNodes,0);
    assert.equal(g.storageMetrics().regionBytes,0);
    assert.equal(events.filter(e=>e[0]===1).length,5);
    assert.equal(events.filter(e=>e[0]===-1).length,5);

    const retained=g.acquire("external",{value:"external"});
    const before=g.metrics();
    assert.throws(()=>g.acquireGraph("broken",key=>{
      if(key==="broken")return {value:key,children:["first","missing"]};
      if(key==="first")return {value:key,children:["external"]};
      throw Error("descriptor failure");
    }),/descriptor failure/);
    assert.deepEqual(g.values(),["external"]);
    assert.equal(g.metrics().edges,before.edges);assert.equal(g.metrics().leases,1);
    assert.throws(()=>g.acquireGraph("cycle",key=>({value:key,children:[key]})),/cyclic immutable/);
    assert.equal(g.metrics().liveNodes,1);retained.close();

    const count=20001,chain=g.acquireGraph(count-1,key=>({value:key,children:key?[key-1]:[]}));
    assert.equal(g.metrics().liveNodes,count);
    assert.equal(g.metrics().leases,1);assert.equal(g.metrics().edges,count-1);
    const prior=g.storageMetrics();chain.close();const after=g.storageMetrics();
    assert.equal(after.retiredRecords-prior.retiredRecords,count);
    assert.equal(after.regionBytes,0);assert.equal(g.metrics().leases,0);
    t.diagnostic(JSON.stringify({adopted:count,temporaryHostLeases:0,retired:count,
      cascadeCalls:after.cascadeCalls-prior.cascadeCalls,releasedBytes:after.regionBytes}));
  }finally{g.close();}
});

test("GS source-owned owner transition identifies exactly the last live owner",()=>{
  const counts=[0n,1n,2n,3n,2n**80n];
  for(const count of counts){
    assert.equal(storage.storage_owner_step(count,true),count+1n);
    if(count>0n)assert.equal(storage.storage_owner_step(count,false),count-1n);
  }
});

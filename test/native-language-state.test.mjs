import test from "node:test";
import assert from "node:assert/strict";
import {createNativeLanguageStateGraph} from "../src/native-language-state.mjs";
import {equalNativeTensorBits} from "../src/native-tensor-numeric.mjs";

const same=(a,b)=>a.length===b.length&&a.every((x,i)=>equalNativeTensorBits(x,b[i]));
const payload=(...xs)=>[Float32Array.from(xs)];
test("one compact causal address across independently partitioned histories; values decide identity",()=>{
  const g=createNativeLanguageStateGraph({empty:payload(0,0),equivalent:same});
  const ids=Array.from({length:4096},(_,i)=>i%101),address=g.advance(g.root,ids),
    a=g.intern(address,payload(1,-0)),split=g.advance(g.root,ids.slice(0,1024)),
    b=g.intern(split,payload(2,3)),continued=g.advance(b,ids.slice(1024));
  assert.equal(continued,address);
  assert.equal(g.intern(continued,payload(1,-0)),a);
  // A token path is only a candidate locator. A different state must
  // remain distinct, even for the same history and signed-zero values.
  const c=g.intern(address,payload(1,+0));
  assert.notEqual(c,a);assert.equal(c.path,a.path);
  assert.equal(g.intern(address,payload(1,+0)),c);
  assert.notEqual(g.advance(g.root,[...ids.slice(0,-1),999]),address);
  const report=g.describe();
  assert.equal(report.pathsUnified,1);
  assert.equal(report.unifiedMaterializations,2);
  assert.equal(report.distinctVariants,1);
  assert.equal(report.pathsCreated,4); // three compact runs, not 8192 nodes
  assert.equal(report.historyTokenBytes,(4096+1024+4096)*4);
  assert.throws(()=>g.intern({length:1},payload(0)),/invalid materialization/);
  assert.throws(()=>g.advance(g.root,[-1]),/invalid token edge/);
  assert.throws(()=>g.advance(g.root,[2**32]),/invalid token edge/);
});
test("independent history payloads are owned by cursors; abandoned states can be collected",async t=>{
  if(typeof global.gc!=="function"){t.skip("run with --expose-gc to test weak lifetime");return;}
  const graph=createNativeLanguageStateGraph({empty:payload(0),equivalent:same});
  let prior=graph.intern(graph.advance(graph.root,[1,2,3]),[new Float32Array(1024*1024)]),
    next=graph.intern(graph.advance(prior,[4]),payload(1)),
    ref=new WeakRef(prior);
  prior=null;
  // WeakRef targets are kept alive through the current JS job.
  // Separate collection attempts by event-loop turns.
  for(let i=0;i<20;i++){
    await new Promise(resolve=>setImmediate(resolve));global.gc();
    if(ref.deref()===undefined)break;
  }
  assert.equal(ref.deref(),undefined);
  assert.equal(next.length,4);
  const independent=graph.advance(graph.root,[1,2,3,4]);
  assert.equal(independent,next.path);
  assert.equal(graph.intern(independent,payload(1)),next);
});
test("raw equality preserves signed zero, NaN payloads and explicit subranges",()=>{
  const a=new Uint32Array([0x80000000,0x7fc00001,0x7fc00002,7]),
    b=new Uint32Array([0,0x7fc00002,0x7fc00002,8]),
    x=new Float32Array(a.buffer),y=new Float32Array(b.buffer);
  assert.equal(equalNativeTensorBits(x,y),false);
  assert.equal(equalNativeTensorBits(x,y,0,0,1),false);
  assert.equal(equalNativeTensorBits(x,y,1,1,1),false);
  assert.equal(equalNativeTensorBits(x,y,2,2,1),true);
  assert.equal(equalNativeTensorBits(x,y,3,3,2),false);
});

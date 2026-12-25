import test from "node:test";
import assert from "node:assert/strict";
import {createNativeLanguageStateGraph} from "../src/native-language-state.mjs";
import {equalNativeTensorBits} from "../src/native-language-model.mjs";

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

function receipt(values,rows=2){
  return {shape:[rows,values.length/rows],data:Float32Array.from(values),metrics:{perLayer:[{layer:0,
    routing:{ids:Uint32Array.from([0,1]),weights:Float32Array.from([0.4,0.6]),shape:[2,1]},metrics:{work:100}}]}};
}
test("transition replay uses certified source identity, route and output demand; results are detached",()=>{
  const g=createNativeLanguageStateGraph({empty:payload(0),equivalent:same,resources:false});
  try{
    const p=g.advance(g.root,[1,2]),a=g.intern(p,payload(3)),r=receipt([1,2,3,4]);
    assert.equal(g.rememberTransition(g.root,p,"ordered-js",a,r,{computeNs:100000}),true);
    r.data.fill(9);r.metrics.perLayer[0].routing.ids.fill(9);
    const last=g.findTransition(g.root,p,"ordered-js",1);
    assert.equal(last.node,a);assert.deepEqual([...last.data],[3,4]);assert.deepEqual(last.shape,[1,2]);
    assert.deepEqual([...last.perLayer[0].routing.ids],[0,1]);
    assert.equal(last.perLayer[0].metrics.work,undefined);
    last.data.fill(7);last.perLayer[0].routing.weights.fill(9);
    const all=g.findTransition(g.root,p,"ordered-js",2);
    assert.deepEqual([...all.data],[1,2,3,4]);assert.deepEqual([...all.perLayer[0].routing.weights],[...Float32Array.from([0.4,0.6])]);
    assert.equal(g.findTransition(g.root,p,"ordered-native",2),undefined);
    const middle=g.intern(g.advance(g.root,[1]),payload(1));
    assert.throws(()=>g.findTransition(middle,p,"ordered-js",1),/invalid transition identity/);
    assert.equal(g.advance(middle,[2]),p);
    assert.equal(g.findTransition(middle,p,"ordered-js",1),undefined);
    assert.throws(()=>g.findTransition(g.root,p,"ordered-js",3),/invalid transition output demand/);
    const other=g.intern(p,payload(4));
    assert.equal(g.rememberTransition(g.root,p,"ordered-js",other,receipt([1,2,3,4])),false);
    assert.equal(g.findTransition(g.root,p,"ordered-js",2),undefined);
    assert.equal(g.rememberTransition(g.root,p,"ordered-js",a,receipt([1,2,3,4])),false);
    assert.equal(g.describe().transitions.conflicts,1);
    assert.equal(g.describe().transitions.retainedStateBytes,0);
    assert.equal(g.describe().transitions.estimatedBytes,0);
  }finally{g.close();}
});
test("a last-row receipt cannot invent earlier logits; a full receipt upgrades the same edge",()=>{
  const g=createNativeLanguageStateGraph({empty:payload(0),equivalent:same,resources:false});
  try{
    const p=g.advance(g.root,[1,2]),a=g.intern(p,payload(3)),last=receipt([3,4],1);
    assert.equal(g.rememberTransition(g.root,p,"ordered",a,last),true);
    assert.equal(g.findTransition(g.root,p,"ordered",2),undefined);
    assert.equal(g.rememberTransition(g.root,p,"ordered",a,receipt([1,2,3,4])),true);
    assert.equal(g.describe().transitions.entries,1);
    assert.deepEqual([...g.findTransition(g.root,p,"ordered",2).data],[1,2,3,4]);
    assert.equal(g.rememberTransition(g.root,p,"ordered",a,last),true);
    assert.deepEqual([...g.findTransition(g.root,p,"ordered",1).data],[3,4]);
    assert.equal(g.rememberTransition(g.root,p,"ordered",a,receipt([1,2,NaN,4])),false);
    assert.equal(g.findTransition(g.root,p,"ordered",1),undefined);
  }finally{g.close();}
});
test("transition result retention shares the resource pool without pinning canonical states",async t=>{
  const {createNativeResourcePool}=await import("../src/native-resources.mjs"),pool=createNativeResourcePool({maxBytes:4096}),
    g=createNativeLanguageStateGraph({empty:payload(0),equivalent:same,resources:pool});
  try{
    const p=g.advance(g.root,[1,2]),a=g.intern(p,payload(1));
    assert.equal(g.rememberTransition(g.root,p,"ordered",a,receipt([1,2,3,4])),true);
    assert.equal(pool.stats().estimatedBytes,g.describe().transitions.estimatedBytes);
    pool.setBudget(0);
    assert.equal(g.findTransition(g.root,p,"ordered",2),undefined);
    assert.equal(g.describe().transitions.entries,0);
    assert.equal(g.intern(p,payload(1)),a);
    assert.equal(g.rememberTransition(g.root,p,"ordered",a,receipt([1,2,3,4])),false);
    pool.setBudget(4096);
    if(typeof global.gc==="function"){
      const path=g.advance(g.root,[3,4]);let node=g.intern(path,[new Float32Array(1024*1024)]);
      assert.equal(g.rememberTransition(g.root,path,"ordered",node,receipt([1,2,3,4])),true);
      const ref=new WeakRef(node);node=null;
      for(let i=0;i<30;i++){
        await new Promise(resolve=>setImmediate(resolve));global.gc();
        if(ref.deref()===undefined)break;
      }
      assert.equal(ref.deref(),undefined);
      assert.equal(g.findTransition(g.root,path,"ordered",2),undefined);
      assert.equal(pool.stats().estimatedBytes,0);
    }
  }finally{g.close();}
  assert.equal(pool.stats().estimatedBytes,0);
});

import test from "node:test";
import assert from "node:assert/strict";
import {persistentNativeSequence,isNativePersistentSequence,nativeSequenceSet,nativeSequenceConcat,nativeSequenceSplice,reduceNativeSequenceBlocks,nativeSequenceAt,nativeSequenceValues,nativeSequenceCommonEdge,encodeNativePersistentSequence,describeNativeSequenceSharing} from "../src/native-persistent-sequence.mjs";
import {nativeEqual,encodeNativeValue} from "../src/native-values.mjs";
import {nativeArguments,runNativeProgram,compileNative,evaluateNative} from "../src/native-language.mjs";
import {emitNativeModule} from "../src/native-codegen.mjs";
import {planNativeSequenceDelta,applyNativeSequenceDelta} from "../src/native-sequence-delta.mjs";
import {compileNativeApplicationModel,createNativeProjection} from "../src/native-projection.mjs";
import {batchNativeState,establishNativeState,prepareNativeStateRequest} from "../src/native-state.mjs";
const initial=Array.from({length:10000},(_,i)=>BigInt(i));
test("persistent updates share exactly the unchanged blocks and preserve prior roots",()=>{
  const a=persistentNativeSequence(initial),b=nativeSequenceSet(a,7000n,-5n);
  assert.equal(isNativePersistentSequence(a),true);
  assert.equal(nativeSequenceAt(a,7000),7000n);assert.equal(nativeSequenceAt(b,7000),-5n);
  assert.equal(nativeSequenceSet(b,7000n,-5n),b);
  assert.equal(nativeSequenceSet(b,-1n,4n),b);
  assert.equal(nativeSequenceSet(b,10000n,4n),b);
  assert.equal(nativeSequenceCommonEdge(a,b),7000);
  assert.equal(nativeSequenceCommonEdge(a,b,true),2999);
  assert.equal(nativeEqual(a,b),false);
  assert.ok(nativeEqual(a,initial));assert.ok(nativeEqual(b,[...b]));
  const sharing=describeNativeSequenceSharing([a,b]);
  assert.ok(sharing.physicalCells<=initial.length+128);
  assert.ok(sharing.maxHeight<=10);
  assert.deepEqual([...nativeSequenceValues(b,6998,7003)],[6998n,6999n,-5n,7001n,7002n]);
});
test("balanced concatenation and exact edge comparison agree with flat oracle across different tree shapes",()=>{
  let a=persistentNativeSequence(initial.slice(0,1024)),flat=initial.slice(0,1024);
  let seed=93;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<1500;i++){
    if(i%3===0){
      const tail=Array.from({length:1+rand(200)},()=>BigInt(rand(1000)-500));
      if(i%2===0){a=nativeSequenceConcat(a,tail);flat=flat.concat(tail);}
      else{a=nativeSequenceConcat(tail,a);flat=tail.concat(flat);}
    }else{
      const at=rand(flat.length),value=BigInt(rand(1000)-500);
      a=nativeSequenceSet(a,BigInt(at),value);flat[at]=value;
    }
    if(i%41===0){
      assert.ok(nativeEqual(a,flat));
      const rebuilt=persistentNativeSequence(flat);
      assert.ok(nativeEqual(a,rebuilt));
      const at=rand(flat.length),changed=nativeSequenceSet(rebuilt,BigInt(at),flat[at]+1n);
      assert.equal(nativeSequenceCommonEdge(a,changed),at);
      assert.equal(nativeSequenceCommonEdge(a,changed,true),flat.length-at-1);
      assert.ok(describeNativeSequenceSharing([a]).maxHeight<2*Math.log2(flat.length)+2);
    }
  }
  assert.deepEqual([...a],flat);
  const x=persistentNativeSequence(initial),y=nativeSequenceConcat(x,x);
  assert.equal(nativeSequenceCommonEdge(x,y),x.length);
  assert.equal(nativeSequenceCommonEdge(y,x,true),x.length);
  assert.deepEqual([...nativeSequenceValues(y,9998,10002)],[9998n,9999n,0n,1n]);
});
test("typed provenance caches canonical encoded values without trusting mutable input",()=>{
  const a=persistentNativeSequence(initial),wire=encodeNativePersistentSequence(a);
  assert.ok(Object.isFrozen(wire));assert.equal(encodeNativeValue(a),wire);
  const fn={parameters:[{name:"keys",type:"ints"}]};
  assert.equal(nativeArguments(fn,{keys:wire},{persistentSequences:true}).get("keys"),a);
  const external=[...wire],admitted=nativeArguments(fn,{keys:external},{persistentSequences:true}).get("keys");
  external[0]="88";
  assert.equal(nativeSequenceAt(admitted,0),0n);
  assert.notEqual(nativeArguments(fn,{keys:external},{persistentSequences:true}).get("keys"),a);
  assert.throws(()=>persistentNativeSequence(Array(1024).fill("bad")),/invalid native integer/);
  assert.throws(()=>nativeSequenceSet(a,0n,"bad"),/invalid native integer/);
  assert.throws(()=>encodeNativePersistentSequence(initial),/expected persistent/);
});
test("interpreter primitives preserve flat/generated semantics while typed state retains structure",async()=>{
  const model=compileNativeApplicationModel([
    "state keys:ints; state prior:ints; state same:bool;",
    "view equal:bool = state.keys == state.prior;",
    "view next:ints = ints_set(state.keys,7000,99);",
    "op change(at:int,value:int) set keys = ints_set(before.keys,arg.at,arg.value);",
    "op save() set prior = before.keys;",
    "op compare() set same = before.keys == before.prior;",
    "op append(key:int) set keys = ints_concat(before.keys,ints(arg.key));"
  ].join("\n"));
  const wire=initial.map(String),state={keys:wire,prior:wire,same:true};
  const established=establishNativeState(model.state,state);
  const patch=prepareNativeStateRequest(model.state,established.state,{operation:"change",arguments:{at:7000,value:99}},{retainState:true});
  assert.equal(patch.status,"ok");assert.equal(patch.after.keys[7000],"99");
  assert.equal(patch.after.prior,established.state.prior);
  assert.ok(nativeEqual(patch.after.prior,wire));
  const fn={parameters:[{name:"keys",type:"ints"}]};
  const before=nativeArguments(fn,{keys:established.state.keys},{persistentSequences:true}).get("keys");
  const after=nativeArguments(fn,{keys:patch.after.keys},{persistentSequences:true}).get("keys");
  assert.ok(describeNativeSequenceSharing([before,after]).physicalCells<=wire.length+128);
  const projection=createNativeProjection(model.graph,established.state);
  const changes=projection.apply({keys:patch.after.keys},{compactSequences:true});
  assert.equal(changes.views.equal,false);
  assert.equal(changes.sequences,undefined); // next already had the replacement
  assert.equal(projection.snapshot().next[7000],"99");
  const next=prepareNativeStateRequest(model.state,patch.after,{operation:"compare",arguments:{}},{retainState:true});
  assert.equal(next.after.same,false);assert.equal(next.after.keys,patch.after.keys);
  const batch=batchNativeState(model.state,established.state,
    Array.from({length:40},(_,i)=>({operation:"change",arguments:{at:100+i*13,value:-i}})),{retainState:true});
  assert.equal(batch.status,"ok");
  const expected=[...wire];for(let i=0;i<40;i++)expected[100+i*13]=String(-i);
  assert.deepEqual(batch.after.keys,expected);
  const program=compileNative("fn put(x:ints,i:int,v:int)->ints = ints_set(x,i,v); fn equal(x:ints,y:ints)->bool = x==y;");
  const generated=await import("data:text/javascript,"+encodeURIComponent(emitNativeModule(program)));
  assert.deepEqual(runNativeProgram(program,"put",{x:initial,i:7000,v:-1}),generated.nativeFunctions.put(initial,7000n,-1n));
  assert.equal(generated.nativeFunctions.equal(initial,[...initial]),true);
});
test("compact deltas plan directly from shared roots or their canonical wire values",()=>{
  const a=persistentNativeSequence(initial),b=nativeSequenceSet(nativeSequenceSet(a,11n,-7n),9000n,-8n);
  const patch=planNativeSequenceDelta(a,b),wire=encodeNativeValue(a),next=encodeNativeValue(b);
  assert.deepEqual(patch.edits,[[11,1,["-7"]],[9000,1,["-8"]]]);
  assert.deepEqual(planNativeSequenceDelta(wire,next),patch);
  assert.deepEqual(applyNativeSequenceDelta(wire,patch),next);
  const append=nativeSequenceConcat(b,[9007199254740993n]);
  assert.deepEqual(planNativeSequenceDelta(b,append).edits,[[10000,0,["9007199254740993"]]]);
  assert.equal(planNativeSequenceDelta(a,persistentNativeSequence(initial)),null);
});

test("canonical splices share surviving nodes, retain balance and support exact ordered reduction",()=>{
  let flat=Array.from({length:8192},(_,i)=>BigInt(i%13-6)),root=persistentNativeSequence(flat.slice()),seed=91;
  const old=root,rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  for(let i=0;i<320;i++){
    const at=rand(flat.length+1),remove=Math.min(rand(13),flat.length-at),
      insert=Array.from({length:rand(19)},()=>BigInt(rand(33)-16));
    root=nativeSequenceSplice(root,at,remove,insert);
    flat.splice(at,remove,...insert);
    if(i%13===0){
      assert.deepEqual([...root],flat);
      assert.ok(describeNativeSequenceSharing([root]).maxHeight<2*Math.log2(root.length)+3);
    }
  }
  assert.deepEqual([...root],flat);
  assert.deepEqual([...old],Array.from({length:8192},(_,i)=>BigInt(i%13-6)));
  const base=persistentNativeSequence(Array.from({length:16384},(_,i)=>BigInt(i))),
    next=nativeSequenceSplice(base,5200,1,[-7n]),cache=new WeakMap(),algebra={
      empty:()=>0n,block:xs=>xs.reduce((a,b)=>a+b,0n),combine:(a,b)=>a+b,
      read:n=>cache.get(n),write:(n,_,v)=>cache.set(n,v)
    },metrics={};
  const a=reduceNativeSequenceBlocks(base,algebra),b=reduceNativeSequenceBlocks(next,algebra,metrics);
  assert.equal(b,a-5207n);
  assert.equal(metrics.evaluatedElements,128);
  assert.equal(metrics.reusedElements,16384-128);
  assert.equal(metrics.compositions,7);
  assert.throws(()=>reduceNativeSequenceBlocks([1n],algebra),/immutable/);
  assert.throws(()=>nativeSequenceSplice(base,-1,1,[3n]),/invalid typed splice/);
  assert.deepEqual([...nativeSequenceSplice(base,0,base.length,[])],[]);
});

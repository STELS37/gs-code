import test from "node:test";
import assert from "node:assert/strict";
import {createNativeLanguageDispatcher,planNativeLanguageSharedPrefixes} from "../src/native-language-dispatch.mjs";

function fixture(options={}){
  const config={vocabSize:8,maxSequenceLength:64},state=new WeakMap(),calls=[];
  const openSession=(tokens=[],revision=0)=>{
    let ids=tokens.slice(),rev=revision;
    const s=Object.freeze({
      describe:()=>({length:ids.length,revision:rev}),
      fork({expectedRevision}={}){if(expectedRevision!==undefined&&expectedRevision!==rev)throw Error("stale revision");return openSession(ids);},
      advance(next){ids=ids.concat(next);rev++;}
    });
    state.set(s,()=>ids.slice());return s;
  };
  const dispatcher=createNativeLanguageDispatcher({config,openSession,stopTokens:[],
    stepBatch(requests,options){
      calls.push({requests:requests.map(r=>({tokens:[...r.tokens],revision:r.expectedRevision})),options});
      if(requests.some(r=>r.tokens.includes(7)))throw Error("injected batch failure");
      const results=requests.map(r=>{
        assert.equal(r.expectedRevision,r.session.describe().revision);
        const context=state.get(r.session)(),data=new Float32Array((options.logits==="all"?r.tokens.length:1)*config.vocabSize);
        let sum=context.reduce((n,x)=>n+x,0),offset=0;
        for(let i=0;i<r.tokens.length;i++){sum+=r.tokens[i];
          if(options.logits==="all"||i===r.tokens.length-1){data[offset+sum%7]=1;offset+=config.vocabSize;}}
        return {data,shape:[data.length/config.vocabSize,config.vocabSize],length:context.length+r.tokens.length,revision:r.expectedRevision+1,metrics:{}};
      });
      for(const r of requests)r.session.advance([...r.tokens]);
      return {results,metrics:{placement:{readBytes:100}}};
    }},{maxWaitMs:5,...options});
  return {dispatcher,calls,state};
}
test("dynamic dispatch coalesces compatible rows, preserves FIFO route order, and counts common cost once",async()=>{
  const {dispatcher:d,calls,state}=fixture({maxBatchRequests:3,maxBatchTokens:5,maxOutputBytes:96});
  try{
    const a=d.open(),b=d.open(),c=d.open(),e=d.open(),f=d.open(),mutable=[1,2];
    const pa=d.step(a,mutable),pb=d.step(b,[3],{backend:"js"}),pc=d.step(c,[4,1]),pe=d.step(e,[2,1]),pf=d.step(f,[1],{logits:"all"});
    mutable[0]=6;
    const out=await Promise.all([pa,pb,pc,pe,pf]);
    assert.deepEqual(calls.map(w=>w.requests.map(r=>r.tokens)),[[[1,2],[4,1]],[[3]],[[2,1]],[[1]]]);
    assert.deepEqual(state.get(a)(),[1,2]);assert.deepEqual(state.get(c)(),[4,1]);
    assert.equal(out[0].metrics.dispatch.wave,out[2].metrics.dispatch.wave);
    assert.equal(out[0].metrics.dispatch.requests,2);
    assert.equal(out[1].metrics.dispatch.requests,1);
    assert.equal(out[0].metrics.placement,undefined);
    const r=d.describe();assert.equal(r.sourceReadBytes,400);assert.equal(r.completed,5);assert.equal(r.sharedRequests,2);
    assert.ok(r.peakWaveRows<=5);assert.ok(r.peakWaveOutputBytes<=96);
  }finally{d.close();}
});
test("admission honors output target, oversized single steps, bounded queue and cancellation",async()=>{
  const {dispatcher:d,calls,state}=fixture({maxWaitMs:30,maxBatchRequests:4,maxBatchTokens:5,maxOutputBytes:64,maxQueuedRequests:3,maxQueuedTokens:12});
  try{
    const a=d.open(),b=d.open(),c=d.open(),extra=d.open(),signal=new AbortController();
    const p=d.step(a,[1,2,3],{logits:"all"}),q=d.step(b,[1],{logits:"all",signal:signal.signal}),r=d.step(c,[2],{logits:"all"});
    await assert.rejects(d.step(extra,[1]),/queue capacity/);
    await assert.rejects(d.step(a,[2]),/pending step/);
    assert.throws(()=>d.fork(a),/pending step/);
    const cancelled=assert.rejects(q,{name:"AbortError"});signal.abort();await cancelled;
    await Promise.all([p,r]);
    assert.deepEqual(state.get(b)(),[]);assert.equal(d.describe().cancelled,1);
    assert.equal(calls[0].requests.length,1);assert.equal(d.describe().oversizedWaves,1);
    const q2=d.step(b,[3]),rejected=assert.rejects(q2,{name:"AbortError"});d.release(b);await rejected;
    const close=d.step(extra,[4]),closed=assert.rejects(close,{name:"AbortError"});d.close();await closed;
    assert.equal(d.describe().queuedTokens,0);assert.equal(d.describe().cancelled,3);
    await assert.rejects(d.step(c,[1]),/closed/);
  }finally{d.close();}
});
test("stale requests are filtered independently; actual wave failures do not publish",async()=>{
  const {dispatcher:d,calls,state}=fixture({maxWaitMs:10});
  try{
    const a=d.open(),b=d.open(),other=fixture().dispatcher;
    try{await assert.rejects(d.step(other.open(),[1]),/unknown session/);}finally{other.close();}
    await assert.rejects(d.step(a,[,1]),/token IDs/);
    const p=d.step(a,[1]),q=d.step(b,[2]);a.advance([6]);
    await assert.rejects(p,/stale revision/);await q;
    assert.deepEqual(calls[0].requests.map(r=>r.tokens),[[2]]);
    const bad=d.step(a,[7]),ok=d.step(b,[3]);const outcomes=await Promise.allSettled([bad,ok]);
    assert.ok(outcomes.every(x=>x.status==="rejected"));
    assert.deepEqual(state.get(a)(),[6]);assert.deepEqual(state.get(b)(),[2]);
    await d.step(a,[2]);
    const fork=d.fork(a,{expectedRevision:a.describe().revision});assert.deepEqual(state.get(fork)(),[6,2]);
    assert.equal(d.describe().failed,3);
  }finally{d.close();}
});
test("generation shares waves through the existing greedy driver and handles unequal completion",async()=>{
  const {dispatcher:d,calls}=fixture({maxWaitMs:5});
  try{
    const [a,b]=await Promise.all([d.generate([1],{maxNewTokens:4}),d.generate([2,1],{maxNewTokens:2})]);
    assert.deepEqual(a.generatedTokens,[1,2,4,1]);
    assert.deepEqual(b.generatedTokens,[3,6]);
    assert.equal(a.metrics.dispatch.waves,4);assert.equal(b.metrics.dispatch.waves,2);
    assert.equal(a.metrics.dispatch.sharedWaves,2);assert.equal(b.metrics.dispatch.sharedWaves,2);
    assert.equal(d.describe().waves,4);assert.equal(d.describe().sourceReadBytes,400);
    assert.deepEqual(calls.map(c=>c.requests.length),[2,2,1,1]);
  }finally{d.close();}
});

test("compressed causal forest shares only prefixes with an identical proven root",()=>{
  const a={},b={},requests=[[a,[1,2,3]],[a,[1,2,4]],[a,[1,2]],[a,[1,2,3]],[b,[1,2,3]]].map(([root,tokens])=>({root,tokens})),
    plan=planNativeLanguageSharedPrefixes(requests);
  assert.equal(plan.logicalRows,14);assert.equal(plan.evaluatedRows,7);assert.equal(plan.eliminatedRows,7);
  assert.equal(plan.terminal.size,4);assert.equal(plan.rootGroups,2);
  for(const [i,path] of plan.paths.entries()){
    assert.deepEqual(path.flatMap(j=>plan.segments[j].tokens),requests[i].tokens);
    for(const [k,j] of path.entries()){
      assert.equal(plan.segments[j].parent,k?path[k-1]:null);
      assert.equal(requests[plan.segments[j].rootIndex].root,requests[i].root);
    }
  }
  let seed=12345;
  for(let trial=0;trial<128;trial++){
    const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
    const rs=Array.from({length:1+random(12)},()=>({root:random(3),tokens:Array.from({length:1+random(20)},()=>random(4))})),
      unique=new Set();
    for(const r of rs)for(let i=1;i<=r.tokens.length;i++)unique.add(JSON.stringify([r.root,r.tokens.slice(0,i)]));
    const p=planNativeLanguageSharedPrefixes(rs);
    assert.equal(p.evaluatedRows,unique.size);
    assert.equal(p.logicalRows,rs.reduce((n,r)=>n+r.tokens.length,0));
    for(const [i,path] of p.paths.entries())assert.deepEqual(path.flatMap(j=>p.segments[j].tokens),rs[i].tokens);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createStorageArena,planStorageLifetimes,verifyStorageLifetimes,planStorageTransfers,storageBranchRequirement} from "../src/native-storage-lifetime.mjs";
import {compileNativePhysical,runNativePhysical,describeNativePhysical} from "../src/native-physical.mjs";
import {verifyPhysicalObjectLayout} from "../src/native-physical-address.mjs";
import {compileNativePhysicalCode,verifyNativePhysicalCode} from "../src/native-physical-codegen.mjs";
import {planNativePhysical} from "../src/native-physical-codegen.mjs";
import {parseNativePhysicalSource} from "../src/native-language.mjs";

const source=readFileSync(new URL("../examples/native-physical-lifetime.gs",import.meta.url),"utf8");
const base=536870912;
test("shared arena coalesces adjacent holes, extends a free tail and checks releases",()=>{
  const a=createStorageArena({alignment:16,capacity:128});
  const x=a.allocate(17),y=a.allocate(16),z=a.allocate(16);
  assert.deepEqual([x,y,z],[0,32,48]);
  a.release(y,16);a.release(z,16);
  const w=a.allocate(80);assert.equal(w,32);assert.equal(a.byteLength,112);
  assert.throws(()=>a.release(w,16),/mismatched/);
  a.release(w,80);assert.throws(()=>a.release(w,80),/mismatched/);
  a.release(x,17);assert.equal(a.allocate(128),0);
  assert.throws(()=>a.allocate(1),/capacity/);
});
test("independent lifetime checker rejects overlaps, invalid offsets and incomplete coverage",()=>{
  const objects=[{id:"a",bytes:32,start:0,end:4},{id:"b",bytes:16,start:2,end:5},{id:"c",bytes:32,start:5,end:8}];
  const p=planStorageLifetimes(objects,{capacity:48,alignment:16});
  assert.equal(p.evidence.peakLiveBytes,48);assert.equal(p.evidence.requiredBytes,48);assert.equal(p.evidence.separateBytes,80);
  assert.deepEqual(verifyStorageLifetimes(objects,p.placements,{capacity:48,alignment:16}),p.evidence);
  assert.throws(()=>verifyStorageLifetimes(objects,p.placements.map(v=>({...v,offset:0})),{capacity:48,alignment:16}),/overlap/);
  assert.throws(()=>verifyStorageLifetimes(objects,p.placements.slice(1),{capacity:48,alignment:16}),/coverage/);
  assert.throws(()=>verifyStorageLifetimes(objects,p.placements.map(v=>({...v,offset:3})),{capacity:48,alignment:16}),/offset/);
});
test("placement is invariant under local names and source encoding, but layout identity differs",()=>{
  const reuse=compileNativePhysical(source),separate=compileNativePhysical(source,{placement:"separate"});
  assert.equal(reuse.semanticHash,separate.semanticHash);
  assert.equal(compileNativePhysical(source.replaceAll("first","alpha").replaceAll("second","beta")).semanticHash,reuse.semanticHash);
  assert.equal(compileNativePhysical(JSON.stringify(parseNativePhysicalSource(source))).semanticHash,reuse.semanticHash);
  assert.notEqual(reuse.allocation.evidence.layoutHash,separate.allocation.evidence.layoutHash);
  assert.equal(reuse.allocation.evidence.requiredBytes,4096);
  assert.equal(separate.allocation.evidence.requiredBytes,8192);
  assert.equal(reuse.allocation.evidence.initializedReads,2);
  assert.deepEqual(reuse.allocation.evidence,verifyPhysicalObjectLayout(reuse));
  assert.equal(describeNativePhysical(reuse).finalMemory[base],undefined);
  assert.equal(reuse.cells.find(c=>c.mode==="scratch").count,1024);
  const narrow=source.replace("count 2048;","count 1024;");
  assert.equal(compileNativePhysical(narrow).allocation.evidence.requiredBytes,4096);
  assert.throws(()=>compileNativePhysical(narrow,{placement:"separate"}),/capacity/);
  assert.throws(()=>verifyPhysicalObjectLayout({...reuse,steps:reuse.steps.map((s,i)=>i===0?{...s,address:base}:s)}),/address refinement/);
  assert.throws(()=>verifyPhysicalObjectLayout({...reuse,objects:reuse.objects.map((o,i)=>i===0?{...o,end:99}:o)}),/lifetime annotation/);
});
test("logical initialization, bounds, ownership, and overlapping lifetimes are enforced",()=>{
  const prefix="arena = "+base+" count 32; local a count 16; local b count 16; physical f(i:index(16),j:index(16),x)->word32 ";
  assert.throws(()=>compileNativePhysical(prefix+"load v=a(i);return v;"),/initialization/);
  assert.throws(()=>compileNativePhysical(prefix+"store a(i)=x;load v=b(i);return v;"),/initialization/);
  assert.throws(()=>compileNativePhysical(prefix+"store a(i)=x;load v=a(j);return v;"),/initialization/);
  assert.throws(()=>compileNativePhysical(prefix+"store a(i+1)=x;return x;"),/index bounds/);
  assert.throws(()=>compileNativePhysical("cell outside: exclusive = "+(base+4)+"; "+prefix+"return x;"),/overlaps external/);
  const m=compileNativePhysical(prefix+"store a(i)=x;store b(i)=x+1;load v=a(i);load w=b(i);return v+w;");
  assert.equal(m.allocation.evidence.requiredBytes,128);
  assert.equal(m.allocation.evidence.peakLiveBytes,128);
  assert.equal(m.allocation.evidence.comparedLivePairs,1);
  assert.throws(()=>verifyPhysicalObjectLayout({...m,allocation:{...m.allocation,placements:m.allocation.placements.map(p=>({...p,offset:0}))}}),/address refinement|overlap/);
  const p=planNativePhysical(m);
  assert.equal(p.evidence.stores,0);assert.equal(p.evidence.loads,0);
  assert.deepEqual(runNativePhysical(m,{i:0,j:0,x:4294967295}),{result:"4294967295",state:{},trace:[]});
});
test("both layouts preserve arbitrary word results and external observations",()=>{
  const augmented=source.replace("physical reuse","cell result_word: exclusive = "+(base+8192)+"; cell out: observable = uart0.data; physical reuse").replace("return w;","store result_word=w;store out=w;return w;");
  let seed=0x397af3n;const next=()=>seed=BigInt.asUintN(32,seed*1664525n+1013904223n);
  for(const placement of ["reuse","separate"]){
    const m=compileNativePhysical(augmented,{placement});
    for(let n=0;n<256;n++){
      const i=n===0?1023:Number(next()%1024n),j=n%2===0?i:Number(next()%1024n),x=n===0?4294967295n:next(),
        expected=String(BigInt.asUintN(32,x+(i===j?3n:0n)));
      assert.deepEqual(runNativePhysical(m,{i,j,x:String(x)},{initial:{[base+8192]:0}}),
        {result:expected,state:{[base+8192]:expected},trace:[{op:"store",address:0x40004000,value:expected}]});
    }
    assert.equal(compileNativePhysicalCode(m).evidence.observableEffects,1);
  }
});
test("lifetime reuse reduces physical bytes and verified machine code across three targets",t=>{
  const a=compileNativePhysical(source,{placement:"separate"}),b=compileNativePhysical(source);
  for(const target of ["armv7m-thumb","x86_64-sysv","riscv32-ilp32"]){
    const old=compileNativePhysicalCode(a,{target}),fast=compileNativePhysicalCode(b,{target});
    assert.equal(old.evidence.semanticHash,fast.evidence.semanticHash);
    assert.equal(fast.evidence.allocation.requiredBytes,4096);
    assert.equal(old.evidence.allocation.requiredBytes,8192);
    assert.ok(fast.evidence.bytes<old.evidence.bytes);
    assert.deepEqual(verifyNativePhysicalCode(b,Buffer.from(fast.hex,"hex"),{target}),fast.evidence);
    assert.throws(()=>verifyNativePhysicalCode(b,Buffer.from(old.hex,"hex"),{target}));
    t.diagnostic(JSON.stringify({target,separate:{bytes:old.evidence.bytes,instructions:old.evidence.instructions,arena:8192},reuse:{bytes:fast.evidence.bytes,instructions:fast.evidence.instructions,arena:4096}}));
  }
});

test("GS dense lifetime sweep covers expiration, equal endpoints and corruption across command batches",()=>{
  const n=4096,width=1800;
  const objects=Array.from({length:n},(_,i)=>({id:"row"+i,bytes:4+4*(i%4),start:i,end:i+width}));
  const placements=objects.map((o,i)=>({id:o.id,offset:(i%width)*16}));
  let pairs=0,peak=0,live=0,total=0;
  for(let i=0;i<n;i++){
    if(i>=width)live-=objects[i-width].bytes;
    pairs+=Math.min(i,width-1);live+=objects[i].bytes;total+=objects[i].bytes;peak=Math.max(peak,live);
  }
  const a=verifyStorageLifetimes(objects.slice().reverse(),placements.slice().reverse(),{capacity:width*16});
  assert.equal(a.comparedLivePairs,pairs);assert.equal(a.peakLiveBytes,peak);
  assert.equal(a.separateBytes,total);assert.equal(a.requiredBytes,width*16);
  assert.deepEqual(a,verifyStorageLifetimes(objects,placements,{capacity:width*16}));
  const corrupt=placements.map(p=>({...p}));corrupt[n-1].offset=corrupt[n-2].offset;
  assert.throws(()=>verifyStorageLifetimes(objects,corrupt,{capacity:width*16}),/simultaneously live objects overlap/);
  const extended=objects.map((o,i)=>i===n-width-1?{...o,end:o.end+1}:o);
  assert.throws(()=>verifyStorageLifetimes(extended,placements,{capacity:width*16}),/simultaneously live objects overlap/);
});
test("lifetime sweep and placement agree with independent pairwise geometry on seeded schedules",()=>{
  let state=0x57b119;
  const rnd=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
  for(let trial=0;trial<80;trial++){
    const alignment=1+rnd(13),objects=Array.from({length:1+rnd(55)},(_,i)=>{
      const start=rnd(70);return {id:"v"+i,bytes:1+rnd(50),start,end:start+1+rnd(35)};
    });
    const plan=planStorageLifetimes(objects,{alignment}),offsets=new Map(plan.placements.map(p=>[p.id,p.offset]));
    const aligned=n=>Math.ceil(n/alignment)*alignment;
    let peak=0,high=0,pairs=0,total=0;
    for(let i=0;i<objects.length;i++){
      const a=objects[i],at=offsets.get(a.id),length=aligned(a.bytes);
      total+=length;high=Math.max(high,at+length);
      peak=Math.max(peak,objects.filter(b=>b.start<=a.start&&a.start<b.end).reduce((s,b)=>s+aligned(b.bytes),0));
      for(let j=0;j<i;j++){
        const b=objects[j],bt=offsets.get(b.id);
        if(a.start<b.end&&b.start<a.end){pairs++;assert.ok(at+length<=bt||bt+aligned(b.bytes)<=at);}
      }
    }
    assert.deepEqual([plan.evidence.separateBytes,plan.evidence.peakLiveBytes,plan.evidence.requiredBytes,plan.evidence.comparedLivePairs],[total,peak,high,pairs]);
    assert.deepEqual(verifyStorageLifetimes(objects,plan.placements,{alignment}),plan.evidence);
  }
});
test("arena alignment and capacity use exact safe-integer endpoints",()=>{
  const max=Number.MAX_SAFE_INTEGER,arena=createStorageArena({alignment:3,capacity:max});
  assert.equal(arena.allocate(max-2),0);
  assert.equal(arena.byteLength,max-1);
  assert.throws(()=>arena.allocate(1),/capacity/);
  assert.throws(()=>createStorageArena({alignment:2}).allocate(max),/alignment overflow/);
});

// Independent reference: reconstruct every free extent from live allocations
// rather than sharing the candidate's free-list/tree implementation.
function referenceArena({alignment,capacity,strategy,reuse=true}){
  const live=new Map();let high=0;
  const align=n=>Math.ceil(n/alignment)*alignment;
  function allocate(bytes){
    const length=align(bytes),holes=[];let previous=0;
    for(const [start,n] of [...live].sort(([a],[b])=>a-b)){
      if(reuse&&start>previous)holes.push({offset:previous,length:start-previous});
      previous=start+n;
    }
    if(reuse&&previous<high)holes.push({offset:previous,length:high-previous});
    const fits=holes.filter(h=>h.length>=length);
    if(strategy==="best-fit")fits.sort((a,b)=>a.length-b.length||a.offset-b.offset);
    const tail=holes.at(-1),offset=fits[0]?.offset??(tail&&tail.offset+tail.length===high?tail.offset:high);
    if(length>capacity-offset)throw new Error("arena capacity exceeded");
    high=Math.max(high,offset+length);live.set(offset,length);return offset;
  }
  function release(offset,bytes){
    if(live.get(offset)!==align(bytes))throw new Error("unknown or mismatched live allocation");
    live.delete(offset);
  }
  return {allocate,release,get byteLength(){return high;}};
}
test("indexed free extents preserve exact first-fit and best-fit semantics through fragmentation",()=>{
  let seed=0x3b13ab21;
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(const strategy of ["first-fit","best-fit"])for(let trial=0;trial<24;trial++){
    const options={alignment:1+rnd(19),capacity:65536,strategy};
    const actual=createStorageArena(options),reference=referenceArena(options),live=new Map();
    function alloc(bytes){
      let expected,observed,error;
      try{expected=reference.allocate(bytes);}catch(e){error=e;}
      if(error)assert.throws(()=>actual.allocate(bytes),/capacity/);
      else{observed=actual.allocate(bytes);assert.equal(observed,expected);live.set(observed,bytes);}
      assert.equal(actual.byteLength,reference.byteLength);
      return observed;
    }
    function release(offset){
      const bytes=live.get(offset);reference.release(offset,bytes);actual.release(offset,bytes);live.delete(offset);
      assert.equal(actual.byteLength,reference.byteLength);
    }
    const holes=[];
    for(let i=0;i<100;i++){holes.push(alloc(1+rnd(127)));alloc(1+rnd(29));}
    for(let i=holes.length-1;i>=0;i--){
      const j=rnd(i+1);[holes[i],holes[j]]=[holes[j],holes[i]];
      release(holes[i]);
    }
    for(let i=0;i<600;i++){
      if(live.size&&rnd(3)===0)release([...live.keys()][rnd(live.size)]);
      else alloc(1+rnd(410));
    }
    for(const offset of [...live.keys()])release(offset);
    // A full coalesce must also discard all obsolete index links.
    const all=alloc(Math.floor(options.capacity/options.alignment)*options.alignment);
    assert.equal(all,0);
    assert.throws(()=>actual.allocate(options.capacity),/capacity/);
    release(all);
    assert.throws(()=>actual.release(all,1),/mismatched/);
    assert.equal(alloc(1),0);
  }
});
test("indexed extents retain boundary ties, capacity failure atomicity and separate placement",()=>{
  for(const strategy of ["first-fit","best-fit"]){
    const arena=createStorageArena({alignment:4,capacity:8192,strategy}),blocks=[];
    for(let i=0;i<80;i++)blocks.push([arena.allocate(48),arena.allocate(16)]);
    for(let i=blocks.length-1;i>=0;i--)arena.release(blocks[i][0],48);
    assert.equal(arena.allocate(32),0);
    assert.equal(arena.allocate(32),64);
    assert.throws(()=>arena.allocate(8192),/capacity/);
    assert.equal(arena.allocate(16),strategy==="best-fit"?32:32);
    for(const [,guard] of blocks)arena.release(guard,16);
    const separate=createStorageArena({alignment:4,capacity:64,reuse:false,strategy});
    const offset=separate.allocate(32);separate.release(offset,32);
    assert.equal(separate.allocate(32),32);
    assert.throws(()=>separate.allocate(1),/capacity/);
  }
});

test("large free indexes survive promotions, rotations, splits and full coalescing",()=>{
  let seed=0x6a09e667;
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(const strategy of ["first-fit","best-fit"]){
    const count=4608,options={alignment:16,capacity:count*512,strategy};
    const arena=createStorageArena(options),reference=referenceArena(options);
    const holes=[],guards=[],live=new Map();
    let cursor=0;
    for(let i=0;i<count;i++){
      const bytes=16*(1+rnd(8)),offset=arena.allocate(bytes),guard=arena.allocate(16);
      assert.equal(offset,cursor);assert.equal(guard,cursor+bytes);cursor+=bytes+16;
      holes.push([offset,bytes]);guards.push([guard,16]);live.set(guard,16);
      // Establish the reference's live set independently from the candidate.
      assert.equal(reference.allocate(bytes),offset);assert.equal(reference.allocate(16),guard);
    }
    const order=Array.from({length:count},(_,i)=>i);
    for(let i=count-1;i>0;i--){const j=rnd(i+1);[order[i],order[j]]=[order[j],order[i]];}
    for(const i of order){arena.release(...holes[i]);reference.release(...holes[i]);}
    for(let i=0;i<320;i++){
      const bytes=16*(1+rnd(10)),offset=arena.allocate(bytes);
      assert.equal(offset,reference.allocate(bytes));live.set(offset,bytes);
      if(i%3===0){
        const guard=guards[order[i]];
        arena.release(...guard);reference.release(...guard);live.delete(guard[0]);
      }
    }
    assert.equal(arena.byteLength,reference.byteLength);
    for(const [offset,bytes] of live){arena.release(offset,bytes);reference.release(offset,bytes);}
    assert.equal(arena.allocate(options.capacity),0);
    assert.equal(reference.allocate(options.capacity),0);
    assert.equal(arena.byteLength,options.capacity);
  }
});

test("packed numeric records grow, recycle, compact and release their physical region",()=>{
  const arena=createStorageArena({alignment:16,capacity:2**32}),holes=[],guards=[];
  for(let i=0;i<5000;i++){holes.push(arena.allocate(16));guards.push(arena.allocate(16));}
  for(let i=0;i<holes.length;i++)arena.release(holes[i],16);
  const full=arena.metadata;
  assert.equal(full.representation,"packed-avl");assert.equal(full.rotationBackend,"wasm");

  assert.equal(full.treeBackend,"gs-record-wasm");assert.ok(full.scratchRecords>=66);
  assert.equal(full.freeExtents,5000);assert.equal(full.coordinateBytes,4);assert.equal(full.recordBytes,21);
  assert.equal(full.packedPayloadBytes,full.recordCapacity*21);
  assert.ok(full.reservedBytes>=full.packedPayloadBytes&&full.reservedBytes-full.packedPayloadBytes<65536);
  const reused=[];
  for(let i=0;i<4100;i++){const x=arena.allocate(16);assert.equal(x,holes[i]);reused.push(x);}
  const reduced=arena.metadata;
  assert.equal(reduced.freeExtents,900);assert.ok(reduced.recordCapacity<full.recordCapacity);
  assert.ok(reduced.reservedBytes<full.reservedBytes);
  for(const x of reused)arena.release(x,16);
  assert.equal(arena.metadata.freeExtents,5000);
  for(const x of guards)arena.release(x,16);
  assert.equal(arena.metadata.representation,"vector");assert.equal(arena.metadata.reservedBytes,0);
  assert.equal(arena.allocate(arena.byteLength),0);
});
test("wide packed coordinates preserve exact addresses through split and retirement in both strategies",()=>{
  for(const strategy of ["first-fit","best-fit"]){
    const arena=createStorageArena({alignment:16,strategy}),prefix=2**52,holes=[],guards=[];
    const n=strategy==="first-fit"?4608:1200;
    assert.equal(arena.allocate(prefix),0);
    for(let i=0;i<n;i++){
      holes.push(arena.allocate(32));guards.push(arena.allocate(16));
      assert.equal(holes[i],prefix+48*i);
    }
    for(const x of holes)arena.release(x,32);
    assert.equal(arena.metadata.coordinateBytes,8);assert.equal(arena.metadata.recordBytes,33);
    for(const x of holes){assert.equal(arena.allocate(16),x);assert.equal(arena.allocate(16),x+16);}
    for(const x of holes){arena.release(x,16);arena.release(x+16,16);}
    for(const x of guards)arena.release(x,16);
    arena.release(0,prefix);
    assert.equal(arena.allocate(prefix+48*n),0);
    assert.equal(arena.metadata.reservedBytes,0);
  }
});

test("GS version lifetime placement transfers only the final reader and certifies every fork",()=>{
  const events=[
    {write:0,bytes:32},{read:0,write:1,bytes:32},
    {read:1,write:2,bytes:32},{read:2,write:3,bytes:32},
    {read:3},{read:1,write:4,bytes:32},{read:4},{read:2}
  ];
  const plan=planStorageTransfers(events);
  assert.deepEqual(plan.lastUses,[2,6,8,5,7]);
  assert.deepEqual(plan.transfers,[false,true,false,false,true]);
  assert.equal(plan.offsets[0],plan.offsets[1]);
  assert.equal(plan.offsets[1],plan.offsets[4]);
  assert.notEqual(plan.offsets[1],plan.offsets[2]);
  assert.notEqual(plan.offsets[2],plan.offsets[3]);
  assert.equal(plan.requiredBytes,96);
  assert.equal(plan.separateVersionBytes,160);
  assert.equal(plan.placement.status,"verified");
  assert.throws(()=>planStorageTransfers([{read:0,write:0,bytes:32}]),/invalid version read/);
  assert.throws(()=>planStorageTransfers([{write:1,bytes:32}]),/invalid version production/);
  const different=planStorageTransfers([{write:0,bytes:16},{read:0,write:1,bytes:32},{read:1}]);
  assert.equal(different.transfers[1],false);
  assert.equal(different.requiredBytes,48);
});

test("version placement matches independent live-interval and copy-on-fork checks",()=>{
  let seed=0x51e3d201;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(let trial=0;trial<32;trial++){
    const n=12+random(100),events=[],starts=[],ends=[],sizes=[],parents=[];
    for(let v=0;v<n;v++){
      const read=v?random(v):undefined,bytes=8*(1+random(8));
      starts[v]=events.length;ends[v]=events.length+1;sizes[v]=bytes;parents[v]=read;
      if(read!==undefined)ends[read]=events.length+1;
      events.push({...(read===undefined?{}:{read}),write:v,bytes});
      if(v&&random(3)===0){const r=random(v+1);ends[r]=events.length+1;events.push({read:r});}
    }
    for(let j=0;j<n;j++){const read=random(n);ends[read]=events.length+1;events.push({read});}
    const plan=planStorageTransfers(events);
    assert.deepEqual(plan.lastUses,ends);
    for(let i=0;i<n;i++){
      const p=parents[i];
      assert.equal(plan.transfers[i],p!==undefined&&sizes[i]===sizes[p]&&ends[p]===starts[i]+1);
      if(plan.transfers[i])assert.equal(plan.offsets[i],plan.offsets[p]);
      for(let j=0;j<i;j++){
        if(ends[j]<=starts[i])continue;
        if(plan.transfers[i]&&p===j)continue;
        assert.ok(plan.offsets[j]+sizes[j]<=plan.offsets[i]||plan.offsets[i]+sizes[i]<=plan.offsets[j]);
      }
    }
  }
  // Independent exhaustive local scheduling: each non-last child
  // retains its parent; the last may take the parent's slot.
  for(let a=0;a<8;a++)for(let b=0;b<=a;b++){
    const best=Math.min(Math.max(1,a,b+1),Math.max(1,b,a+1));
    assert.equal(storageBranchRequirement(a,b),best);
  }
});


test("multi-predecessor lifetime placement preserves immutable captures and repeated reads",()=>{
  const events=[{write:0,bytes:24},{write:1,bytes:16},{reads:[0,1],write:2,bytes:24},
    {reads:[2,2],write:3,bytes:24},{reads:[1,3],write:4,bytes:16},{reads:[4,3]}];
  const plan=planStorageTransfers(events);
  assert.deepEqual(plan.lastUses,[3,5,4,6,6]);
  assert.deepEqual(plan.transfers,[false,false,true,false,true]);
  assert.equal(plan.offsets[0],plan.offsets[2]);
  assert.notEqual(plan.offsets[2],plan.offsets[3]);
  assert.equal(plan.offsets[1],plan.offsets[4]);
  assert.equal(plan.placement.status,"verified");
  let seed=0x7842a519;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
  for(let trial=0;trial<48;trial++){
    const n=16+random(60),events=[],starts=[],ends=[],sizes=[],parents=[];
    for(let v=0;v<n;v++){
      const reads=v?Array.from({length:1+random(4)},()=>random(v)):[],
        bytes=8*(1+random(8)),i=events.length;
      starts[v]=i;ends[v]=i+1;sizes[v]=bytes;parents[v]=reads;
      for(const r of reads)ends[r]=i+1;
      events.push({reads,write:v,bytes});
      if(v&&random(4)===0){
        const rs=Array.from({length:1+random(3)},()=>random(v+1));
        for(const r of rs)ends[r]=events.length+1;
        events.push({reads:rs});
      }
    }
    const layout=planStorageTransfers(events);
    assert.deepEqual(layout.lastUses,ends);
    for(let i=0;i<n;i++){
      const rs=parents[i],p=rs[0],transfer=p!==undefined&&sizes[p]===sizes[i]&&
        ends[p]===starts[i]+1&&rs.filter(r=>r===p).length===1;
      assert.equal(layout.transfers[i],transfer);
      if(transfer)assert.equal(layout.offsets[i],layout.offsets[p]);
      for(let j=0;j<i;j++){
        if(ends[j]<=starts[i]||transfer&&j===p)continue;
        assert.ok(layout.offsets[j]+sizes[j]<=layout.offsets[i]||
          layout.offsets[i]+sizes[i]<=layout.offsets[j]);
      }
    }
  }
  for(const event of [{reads:[0],write:0,bytes:8},{reads:[],read:0,write:0,bytes:8},{reads:[-1],write:0,bytes:8}])
    assert.throws(()=>planStorageTransfers([event]),/invalid version read/);
});


test("arena capacity summary is the largest exact aligned free extent, including its extendible tail",()=>{
  let state=835173;const random=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n;};
  for(const strategy of ["first-fit","best-fit"])for(const reuse of [true,false]){
    for(const alignment of [1,3,8,17]){
      const capacity=50003,arena=createStorageArena({alignment,capacity,strategy,reuse}),live=new Map();
      function oracle(){
        let cursor=0,largest=0;
        if(reuse){
          for(const [offset,length] of [...live].sort((a,b)=>a[0]-b[0])){
            largest=Math.max(largest,offset-cursor);cursor=offset+length;
          }
        }else cursor=arena.byteLength;
        const tail=capacity-cursor;
        return Math.max(largest,tail-tail%alignment);
      }
      for(let i=0;i<1000;i++){
        assert.equal(arena.availableBytes,oracle());
        if(live.size&&random(4)===0){
          const [offset,length]=[...live][random(live.size)];arena.release(offset,length);live.delete(offset);
        }else{
          const bytes=1+random(1700);
          if(bytes>arena.availableBytes)assert.throws(()=>arena.allocate(bytes),/capacity/);
          else{const offset=arena.allocate(bytes);live.set(offset,Math.ceil(bytes/alignment)*alignment);}
        }
      }
      for(const [offset,length] of live)arena.release(offset,length);
      assert.equal(arena.availableBytes,reuse?capacity-capacity%alignment:oracle());
    }
  }
  // Exercise the promoted tree's cached maximum and its tail coalescing.
  for(const strategy of ["first-fit","best-fit"]){
    const arena=createStorageArena({alignment:8,capacity:160008,strategy}),holes=[],guards=[];
    for(let i=0;i<5000;i++){holes.push([arena.allocate(8+8*(i%3)),8+8*(i%3)]);guards.push(arena.allocate(8));}
    for(const [p,n] of holes)arena.release(p,n);
    assert.equal(arena.metadata.representation,"packed-avl");
    assert.equal(arena.availableBytes,160008-arena.byteLength);
    arena.release(guards.pop(),8);
    assert.equal(arena.availableBytes,160008-arena.byteLength+8+8*(4999%3)+8);
    for(const p of guards)arena.release(p,8);
    assert.equal(arena.availableBytes,160008);
  }
});

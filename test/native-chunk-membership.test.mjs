import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {hashObject} from "../src/snapshot.mjs";
import {createNativeChunkMembership} from "../src/native-chunk-membership.mjs";
import {nativeFunctions as geometry} from "../scripts/legacy-archive/generated/native-state-directory.mjs";
import {createNativeApplication} from "../src/native-application.mjs";

test("GS directory geometry preserves both historical layouts at every radix and anchor boundary",()=>{
  const stride=(n,base)=>{let x=base;while(n>x*32)x*=32;return x;};
  let cases=0;
  for(const base of [1,1024]){
    const f=base===1?geometry.state_chunk_stride:geometry.state_ordinal_stride;
    for(let n=0;n<=4294967295;n=n===0?1:n*2){
      for(const at of [n-1,n,n+1])if(at>=0&&at<=4294967295){
        assert.equal(Number(f(BigInt(at))),stride(at,base));cases++;
      }
    }
    assert.equal(Number(f(4294967295n)),stride(4294967295,base));
  }
  for(let n=0;n<=2048;n++)assert.equal(Number(geometry.state_anchor_policy(BigInt(n))),n<256?0:n<1024?1:2);
  for(let lo=0;lo<16;lo++)for(let hi=lo+1;hi<=32;hi++){
    const mid=Math.floor((lo+hi)/2);
    for(const skip of [false,true]){
      assert.equal(geometry.state_rank_lo(BigInt(lo),BigInt(mid),BigInt(hi),skip),BigInt(skip?mid+1:lo));
      assert.equal(geometry.state_rank_hi(BigInt(lo),BigInt(mid),BigInt(hi),skip),BigInt(skip?hi:mid));
    }
  }
  assert.ok(cases>100);
});
test("incremental membership exactly matches the flat oracle through edits, moves and repeated blocks",()=>{
  let seed=733;const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  const data=new Map();
  const ref=values=>{const hash=hashObject(values);data.set(hash,values);return {hash,length:values.length};};
  const load=r=>data.get(r.hash),index=createNativeChunkMembership();
  let blocks=Array.from({length:12},()=>ref(Array.from({length:1+rand(25)},()=>String(rand(50)-25))));
  function verify(){
    const keys=[...new Set(blocks.flatMap(load))],positions=new Map(keys.map((k,i)=>[k,i]));
    assert.equal(index.keys.length,keys.length);
    assert.deepEqual(index.keys.slice(0,keys.length),keys);
    for(const key of ["-999",...data.values().next().value,...keys])assert.equal(index.positions.get(key),positions.get(key));
    for(let j=0;j<10;j++){
      const lo=rand(keys.length+1),hi=lo+rand(keys.length-lo+1);
      assert.deepEqual(index.keys.slice(lo,hi),keys.slice(lo,hi));
    }
  }
  index.replace(blocks,load);verify();
  for(let i=0;i<400;i++){
    const next=blocks.slice(),at=rand(next.length+1);
    switch(i%6){
      case 0:next.splice(at,0,ref(Array.from({length:1+rand(18)},()=>String(rand(50)-25))));break;
      case 1:if(next.length)next.splice(rand(next.length),1);break;
      case 2:if(next.length)next.splice(at,0,next[rand(next.length)]);break;
      case 3:if(next.length>1){const [item]=next.splice(rand(next.length),1);next.splice(rand(next.length+1),0,item);}break;
      case 4:if(next.length){const j=rand(next.length),values=load(next[j]).slice();values[rand(values.length)]=String(rand(50)-25);next[j]=ref(values);}break;
      case 5:if(i%31===0)next.reverse();break;
    }
    if(next.length>30)next.splice(10,next.length-25);
    index.replace(next,load);blocks=next;verify();
  }
  const before=index.keys.slice(0,index.keys.length);
  assert.throws(()=>index.replace([...blocks,{hash:"absent",length:3}],()=>{throw Error("missing block");}),/missing block/);
  assert.deepEqual(index.keys.slice(0,index.keys.length),before);
  index.replace([],load);assert.equal(index.keys.length,0);
  assert.deepEqual(index.keys.slice(0,0),[]);assert.equal(index.positions.get("0"),undefined);
});
test("the shared key directory preserves raw first ordinals and multiplicities across block moves and repeated identities",()=>{
  const index=createNativeChunkMembership({raw:true,keyValid:k=>typeof k==="string"}),bodies=new Map();
  let seed=12345;
  const rand=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n;
  const ref=values=>{const hash=hashObject(values);bodies.set(hash,values);return {hash,length:values.length};},
    read=r=>bodies.get(r.hash);
  const possible=["a","b","c","中文","\u0000","90071992547409931234567890123456789",""];
  let blocks=Array.from({length:9},()=>ref(Array.from({length:rand(15)+1},()=>possible[rand(possible.length)])));
  function verify(){
    const values=blocks.flatMap(read),distinct=[...new Set(values)];
    assert.deepEqual(index.keys.slice(0,index.keys.length),distinct);
    for(const key of [...possible,"missing"]){
      assert.deepEqual(index.observe(key),{first:values.indexOf(key),count:values.filter(v=>v===key).length});
      assert.equal(index.positions.get(key),distinct.includes(key)?distinct.indexOf(key):undefined);
    }
  }
  index.replace(blocks,read);verify();
  for(let i=0;i<200;i++){
    const next=blocks.slice(),at=rand(next.length+1);
    if(i%4===0)next.splice(at,0,ref(Array.from({length:rand(9)+1},()=>possible[rand(possible.length)])));
    else if(i%4===1&&next.length)next.splice(rand(next.length),1);
    else if(i%4===2&&next.length)next.splice(at,0,next[rand(next.length)]);
    else next.reverse();
    if(next.length>20)next.splice(2,next.length-17);
    index.replace(next,read);blocks=next;verify();
  }
  const bytes=index.retainedBytes();
  assert.ok(bytes>0);
  const result=index.replace([...blocks,ref(["new key"])],read,{maxBytes:1});
  assert.equal(result.admitted,false);assert.equal(index.retainedBytes(),bytes);verify();
  assert.throws(()=>index.replace([...blocks,{hash:"missing",length:1}],()=>{throw Error("missing body");}),/missing body/);
  verify();
  index.replace([],read);blocks=[];verify();
});

test("real durable application reuses unordered membership blocks through point edits and duplicate retirement",async t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-chunk-membership-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const model='state keys:ints; view entities:ints = state.keys; op edit(i:int,v:int) set keys = ints_set(before.keys,arg.i,arg.v); screen "Entities"; repeat entities "Items" view.entities viewport 480; value key "Key" item.key; end; end;';
  const keys=Array.from({length:100000},(_,i)=>String((i*7919)%30001)),options={model,storePath:dir,stateBackend:"tree",solver:"native"};
  const initialized=await createNativeApplication({...options,initialState:{keys}});initialized.close();
  const app=await createNativeApplication(options);
  try{
    const window={id:"entities",start:29900,count:20,track:["0","7919","30000","-5","9007199254740993123456789"]};
    const first=app.demand({contractHash:app.contract.contractHash,presentation:true,windows:[window]});
    const verify=(r,source)=>{
      const keys=[...new Set(source)],positions=new Map(keys.map((k,i)=>[k,i]));
      assert.equal(r.length,keys.length);assert.deepEqual(r.keys,keys.slice(r.start,r.start+window.count));
      assert.deepEqual(r.locations,window.track.map(k=>[k,positions.get(k)??null]));
    };
    verify(first.windows[0],keys);
    const before=app.storageMetrics();
    assert.equal(before.membershipUpdates,1);
    assert.ok(before.membershipLoadedCells>0&&before.membershipLoadedCells<=keys.length);
    const edit=(head,i,v)=>app.invoke("apply",{contractHash:app.contract.contractHash,expectedRevision:head.revision,expectedStateHash:head.stateHash,
      operation:"edit",arguments:{i,v},response:"presentation",windows:[window]});
    const next=edit(first,50123,"9007199254740993123456789");keys[50123]="9007199254740993123456789";
    verify(next.snapshot.windows[0],keys);
    const after=app.storageMetrics();
    assert.equal(after.membershipUpdates-before.membershipUpdates,1);
    assert.ok(after.membershipLoadedCells-before.membershipLoadedCells<=4096);
    assert.ok(after.membershipAffectedKeys-before.membershipAffectedKeys<=4096);
    assert.ok(after.membershipRetainedChunks-before.membershipRetainedChunks>50);
    const retired=edit(next,50123,"0");keys[50123]="0";verify(retired.snapshot.windows[0],keys);
    t.diagnostic(JSON.stringify({logicalCells:100000,initialLoadedCells:before.membershipLoadedCells,
      changedLoadedCells:after.membershipLoadedCells-before.membershipLoadedCells,changedBlocks:after.membershipLoadedBlocks-before.membershipLoadedBlocks,
      affectedKeys:after.membershipAffectedKeys-before.membershipAffectedKeys,retainedChunks:after.membershipRetainedChunks-before.membershipRetainedChunks,
      rebuiltChunks:after.membershipRebuiltChunks-before.membershipRebuiltChunks}));
  }finally{app.close();}
});

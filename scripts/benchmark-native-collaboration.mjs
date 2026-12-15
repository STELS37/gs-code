import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession,nativeEditDelta} from "../src/native-edit-session.mjs";
import {nativeJournalStorage} from "../src/native-journal-pack.mjs";
import {hashObject} from "../src/snapshot.mjs";

const queueMode=process.argv.includes("--queue"),reclaimMode=process.argv.includes("--reclaim");
const args=process.argv.slice(2).filter(value=>!["--queue","--reclaim"].includes(value));
const count=Number(args[0]??(reclaimMode?256:queueMode?1000:32)),repeats=Number(args[1]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected positive proposal count and repeats");
const root=mkdtempSync(path.join(tmpdir(),"gs-collaboration-bench-"));
const source=offset=>Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result >= x = x+"+(offset?i+1:0)+";").join("\n");
const program=queueMode||reclaimMode?undefined:compileNative(source(false),{schema:nativeGraphSchema});
const expected=queueMode||reclaimMode?undefined:compileNative(source(true),{schema:nativeGraphSchema});
function commitSize(directory){
  const stats=nativeJournalStorage(directory),genesis=statSync(path.join(directory,"0000000000000000.json"));
  return {files:stats.entries-1,physicalFiles:stats.physicalFiles-1,logicalBytes:stats.storedBytes-genesis.size,allocatedBytes:stats.allocatedBytes-genesis.blocks*512};
}
async function run(mode,index){
  const dir=path.join(root,mode+"-"+index),proofCacheDir=path.join(root,"proof-"+mode+"-"+index);
  let store=openNativeStore(dir),author,integrator;
  try{
    store.initialize(program);store.close();store=undefined;
    const open=()=>createNativeEditSession({store:openNativeStore(dir),proofCacheDir});
    author=await open();const ids=[];
    for(let i=0;i<count;i++){
      const name="f"+i,target={function:name,section:"body",path:[1]};
      const node=await author.inspect({expectedRevision:0,target});
      const proposal=await author.preview({expectedRevision:0,goals:[name+"=before.result+"+(i+1)],
        operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:i+1}}],limit:0});
      assert.equal(proposal.taskGoals.status,"proven");ids.push(proposal.handoffId);
    }
    await author.close();author=undefined;
    integrator=await open();const t=performance.now();
    if(mode==="sequential"){
      for(const handoffId of ids)assert.equal((await integrator.integrate({handoffId})).status,"merged");
    }else assert.equal((await integrator.compose({handoffIds:ids,limit:0})).status,"composed");
    const elapsedMs=performance.now()-t;
    const head=await integrator.status({limit:0});
    assert.equal(head.semanticHash,expected.semanticHash);
    for(let i=0;i<count;i++)
      assert.equal((await integrator.run({expectedRevision:head.revision,function:"f"+i,arguments:{x:10}})).value,String(11+i));
    const integrated=await integrator.memory({state:"integrated",limit:0});
    assert.equal(integrated.total,count);
    await integrator.close();integrator=undefined;
    store=openNativeStore(dir);
    return {elapsedMs,revision:head.revision,objects:store.stats().objects,
      programCommits:commitSize(path.join(dir,"commits")),semanticMemory:commitSize(path.join(dir,"agent-memory","commits"))};
  }finally{await author?.close();await integrator?.close();store?.close();}
}
const median=values=>{const a=values.slice().sort((x,y)=>x-y),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
function queueRun(index){
  const directory=path.join(root,"queue-"+index),store=openNativeStore(directory);
  try{
    const source=value=>"fn f(x:int) -> int ensures result >= 0 = "+value+";";
    const base=compileNative(source(0),{schema:nativeGraphSchema});
    store.initialize(base);
    const memory=store.agentMemory(),ids=[];
    for(let n=1;n<=count;n++){
      const candidate=compileNative(source(n),{schema:nativeGraphSchema});
      ids.push(memory.putHandoff({revision:0,baseline:base.semanticHash,candidate:candidate.semanticHash,
        operations:nativeEditDelta(base,candidate)}));
    }
    const active=Math.min(count,8),retired=ids.slice(0,count-active);
    const receipt=(revision,retire,restore)=>({schema:"gs-code/native-goal-lifecycle-v2",
      parentRevision:revision-1,candidate:base.semanticHash,activate:[],retire:[],rechecked:[],
      handoffs:{retire:[...retire].sort(),restore:[...restore].sort()}});
    if(retired.length)store.commit(0,base,receipt(1,retired,[]));
    const queries=1000,scan=()=>memory.list({state:"pending",revision:0,limit:0}),
      indexed=()=>memory.list({state:"pending",limit:0});
    function measure(query){
      const start=performance.now();
      for(let n=0;n<queries;n++)assert.equal(query().total,active);
      return (performance.now()-start)/queries;
    }
    for(let n=0;n<10;n++)assert.equal(scan().total,active);
    const scanMs=measure(scan),start=performance.now();
    assert.equal(indexed().total,active);
    const coldBuildMs=performance.now()-start,initial=memory.fragmentStats().pendingSelection;
    const indexedMs=measure(indexed),steady=memory.fragmentStats().pendingSelection;
    assert.equal(initial.examined,count);assert.equal(steady.examined,0);
    assert.deepEqual(memory.list({state:"pending",limit:active}).records.map(item=>item.id),ids.slice(-active));
    let delta;
    if(retired.length){
      store.commit(1,base,receipt(2,[],[retired[0]]));
      assert.equal(indexed().total,active+1);delta=memory.fragmentStats().pendingSelection;
      assert.equal(delta.examined,1);
    }
    return {queries,active,scanMs,indexedMs,coldBuildMs,initial,steady,delta};
  }finally{store.close();}
}
function reclaimRun(index){
  const directory=path.join(root,"reclaim-"+index),store=openNativeStore(directory);
  try{
    const source=(text,n)=>"fn f()->text="+JSON.stringify(text)+"; fn g()->int="+n+";";
    const base=compileNative(source("",0),{schema:nativeGraphSchema});store.initialize(base);
    const memory=store.agentMemory(),ids=[],live=Math.max(1,Math.floor(count/8));
    const data=n=>Array.from({length:128},(_,i)=>hashObject(["retention-benchmark",n,i])).join("");
    for(let n=0;n<count;n++){
      // One shared 8 KiB expression occurs first in a discarded proposal
      // and is then used by every survivor, whose second edit is distinct.
      const shared=n===0||n>=count-live;
      const candidate=compileNative(source(data(shared?0:n),n),{schema:nativeGraphSchema});
      ids.push(memory.putHandoff({revision:0,baseline:base.semanticHash,candidate:candidate.semanticHash,
        operations:nativeEditDelta(base,candidate)}));
    }
    const kept=ids.slice(-live).map(id=>memory.get(id)),removed=ids.slice(0,count-live).sort();
    if(removed.length)store.commit(0,base,{schema:"gs-code/native-goal-lifecycle-v3",parentRevision:0,candidate:base.semanticHash,
      activate:[],retire:[],rechecked:[],handoffs:{retire:[],restore:[],forget:removed}});
    const start=performance.now(),result=memory.reclaim(),elapsedMs=performance.now()-start;
    assert.equal(result.removed,removed.length);assert.equal(result.retained,kept.length);
    for(const record of kept)assert.deepEqual(memory.get(record.id),record);
    for(const id of removed)assert.equal(memory.get(id),undefined);
    const cold=openNativeStore(directory);
    try{
      assert.deepEqual([...cold.agentMemory().records()],kept);
      assert.equal(cold.head().program.semanticHash,base.semanticHash);
    }finally{cold.close();}
    return {elapsedMs,removed:result.removed,retained:result.retained,before:result.before,after:result.after};
  }finally{store.close();}
}
try{
  if(reclaimMode){
    const runs=Array.from({length:repeats},(_,index)=>reclaimRun(index));
    console.log(JSON.stringify({proposals:count,repeats,
      medianMs:median(runs.map(run=>run.elapsedMs)),
      medianBeforeAllocatedBytes:median(runs.map(run=>run.before.allocatedBytes)),
      medianAfterAllocatedBytes:median(runs.map(run=>run.after.allocatedBytes)),
      medianBeforeStoredBytes:median(runs.map(run=>run.before.storedBytes)),
      medianAfterStoredBytes:median(runs.map(run=>run.after.storedBytes)),
      runs,scope:"Synthetic local store with deterministic 8 KiB text bodies, one shared first owner and distinct remaining edits. Time covers physical retention only; setup, program lifecycle publication, cold verification and cleanup excluded. Bytes include agent-memory commits and checkpoints; not accepted program history, proof memo, process memory or filesystem directory metadata."},null,2));
  }else if(queueMode){
    const runs=Array.from({length:repeats},(_,index)=>queueRun(index));
    const medianMs=Object.fromEntries(["scanMs","indexedMs","coldBuildMs"].map(key=>[key,median(runs.map(run=>run[key]))]));
    console.log(JSON.stringify({proposals:count,repeats,medianMs,runs,
      scope:"Synthetic local store: all proposals authored at revision zero, all but eight retired atomically. The revision-filtered scan before first queue demand and unfiltered indexed count are equivalent in this fixture. Timing per query includes journal refresh and assertion, excludes setup. The indexed query follows only new rows and changed receipts."},null,2));
  }else{
  const runs={sequential:[],batch:[]};
  for(let i=0;i<repeats;i++){
    for(const mode of i%2?["batch","sequential"]:["sequential","batch"])
      runs[mode].push(await run(mode,i));
  }
  console.log(JSON.stringify({proposals:count,repeats,finalSemanticHash:expected.semanticHash,
    medianMs:Object.fromEntries(Object.entries(runs).map(([mode,rs])=>[mode,median(rs.map(r=>r.elapsedMs))])),
    runs,scope:"Synthetic independent graph-native tasks in one process, fresh directory stores and separate proof memo paths, alternating mode order. Timed integration only; proposal preparation, opening, independent final checks and cleanup excluded. Journal bytes count each physical inode once and exclude genesis, proof memo and directory metadata; allocated bytes use filesystem blocks. Automatic packing is enabled."},null,2));
  }
}finally{rmSync(root,{recursive:true,force:true});}

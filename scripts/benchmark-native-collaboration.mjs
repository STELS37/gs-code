import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeJournalStorage} from "../src/native-journal-pack.mjs";

const count=Number(process.argv[2]??32),repeats=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected positive proposal count and repeats");
const root=mkdtempSync(path.join(tmpdir(),"gs-collaboration-bench-"));
const source=offset=>Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result >= x = x+"+(offset?i+1:0)+";").join("\n");
const program=compileNative(source(false),{schema:nativeGraphSchema});
const expected=compileNative(source(true),{schema:nativeGraphSchema});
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
try{
  const runs={sequential:[],batch:[]};
  for(let i=0;i<repeats;i++){
    for(const mode of i%2?["batch","sequential"]:["sequential","batch"])
      runs[mode].push(await run(mode,i));
  }
  const median=values=>{const a=values.slice().sort((x,y)=>x-y),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
  console.log(JSON.stringify({proposals:count,repeats,finalSemanticHash:expected.semanticHash,
    medianMs:Object.fromEntries(Object.entries(runs).map(([mode,rs])=>[mode,median(rs.map(r=>r.elapsedMs))])),
    runs,scope:"Synthetic independent graph-native tasks in one process, fresh directory stores and separate proof memo paths, alternating mode order. Timed integration only; proposal preparation, opening, independent final checks and cleanup excluded. Journal bytes count each physical inode once and exclude genesis, proof memo and directory metadata; allocated bytes use filesystem blocks. Automatic packing is enabled."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}

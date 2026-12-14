// Reproduce the same logical task history with and without canonical fragment
// references, both using the existing physical packing mechanism.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeAgentMemory,nativeTaskId} from "../src/native-agent-memory.mjs";
import {hashObject} from "../src/snapshot.mjs";

const count=Number(process.argv[2]??256),functions=Number(process.argv[3]??64),repeats=Number(process.argv[4]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(functions)||functions<1||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected positive task, function and repeat counts");
const root=mkdtempSync(path.join(tmpdir(),"gs-memory-fragments-bench-"));
const program=compileNative(Array.from({length:functions},(_,i)=>"fn f"+i+"(x:int)->int ensures result >= x = x+"+i+";").join("\n")+"\nfn unique(x:int)->int ensures result >= x = x;");
const identity=hashObject("gs-code/native-memory-fragment-bench-v1");
const options={projectIdentity:identity,revisionHash:()=>program.semanticHash,indexCheckpoints:false,deduplicateExpressions:false};
const common=Array.from({length:functions},(_,i)=>"f"+i+"=before.result+1");
const tasks=Array.from({length:count},(_,i)=>{
  // Identical historical definitions on multiple metadata revisions,
  // with one additional task-specific relation.
  const compiled=compileNativeTask(program,[...common,"unique=before.result+"+(i+2)]);
  return {kind:"task",id:nativeTaskId(i,program.semanticHash,compiled.goalsHash),revision:i,
    baseline:program.semanticHash,goalsHash:compiled.goalsHash,goals:compiled.goals};
});
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
function run(mode,round){
  const dir=path.join(root,mode+"-"+round);
  let t=performance.now(),memory=openNativeAgentMemory(dir,{...options,deduplicateFragments:mode!=="inline"});
  for(const task of tasks)assert.equal(memory.putTask(task),task.id);
  const stats=memory.storage();memory.close();
  const writeMs=performance.now()-t;
  memory=openNativeAgentMemory(dir,options);
  let result;
  try{
    t=performance.now();const listing=memory.list({kind:"task",limit:0});const replayMs=performance.now()-t;
    assert.equal(listing.total,count);
    const fragments=memory.fragmentStats();
    t=performance.now();
    let checked=0;
    for(const record of memory.records()){
      assert.deepEqual(record,tasks[checked]);
      assert.equal(restoreNativeTask(program,record.goals,record.goalsHash).goalsHash,tasks[checked].goalsHash);
      checked++;
    }
    assert.equal(checked,count);
    result={writeMs,replayMs,readAndRestoreMs:performance.now()-t,storage:stats,fragments};
  }finally{memory.close();}
  if(mode==="referenced"){
    const checkpointOptions={...options,indexCheckpoints:true,indexCheckpointMinRecords:Math.min(256,count)};
    const recover=()=>{
      const start=performance.now(),session=openNativeAgentMemory(dir,checkpointOptions);
      try{
        assert.equal(session.list({kind:"task",limit:0}).total,count);
        const elapsedMs=performance.now()-start,stats=session.fragmentStats();
        for(const n of [0,Math.floor(count/2),count-1])assert.deepEqual(session.get(tasks[n].id),tasks[n]);
        return {elapsedMs,recovery:stats.indexRecovery,replay:stats.lastReplay,storage:session.storage().indexCheckpoint};
      }finally{session.close();}
    };
    const build=recover(),reopen=recover();
    if(build.recovery?.status==="created"){
      assert.equal(reopen.recovery.status,"reused");assert.equal(reopen.replay.records,0);assert.equal(reopen.replay.restoredRecords,count);
    }
    result.index={build,reopen};
  }
  return result;
}
try{
  const runs={inline:[],referenced:[]};
  for(let i=0;i<repeats;i++)for(const mode of i%2?["referenced","inline"]:["inline","referenced"])runs[mode].push(run(mode,i));
  console.log(JSON.stringify({count,functions,repeats,
    sample:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,{storage:v[0].storage,fragments:v[0].fragments}])),
    medianMs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,Object.fromEntries(["writeMs","replayMs","readAndRestoreMs"].map(m=>[m,median(v.map(r=>r[m]))]))])),
    indexRecovery:{sample:runs.referenced[0].index,medianBuildMs:median(runs.referenced.map(r=>r.index.build.elapsedMs)),
      medianReopenMs:median(runs.referenced.map(r=>r.index.reopen.elapsedMs))},
    scope:"Typed native task definitions, repeated canonical goal relations across distinct task IDs and metadata revisions. Both paths pack sealed journal ranges. Both modes use the same agent memory writer and reader with only fragment encoding switched and checkpoints disabled. Replay uses a bounded transient source cache. The separate recovery comparison enables the derived index checkpoint after the full-replay measurement. Independent full restoration validates every task against its original domain. File-block counts exclude directory metadata and proof caches."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}

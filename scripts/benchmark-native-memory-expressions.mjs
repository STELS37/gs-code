// Same native goal identities; compare whole-goal references alone with
// canonical typed expression pools. Both use the existing packed journal.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeAgentMemory,nativeTaskId} from "../src/native-agent-memory.mjs";
import {hashObject} from "../src/snapshot.mjs";

const count=Number(process.argv[2]??128),depth=Number(process.argv[3]??32),repeats=Number(process.argv[4]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(depth)||depth<2||depth>96||
  !Number.isSafeInteger(repeats)||repeats<1)throw new Error("Expected positive task/repeat counts and expression depth 2..96");
const root=mkdtempSync(path.join(tmpdir(),"gs-memory-expressions-bench-"));
const program=compileNative("fn f(x:int)->int = x; fn g(x:int)->int = x;");
const identity=hashObject("gs-code/native-memory-expressions-bench-v1");
const options={projectIdentity:identity,revisionHash:()=>program.semanticHash,indexCheckpoints:false};
const op=(name,...args)=>({op:name,args}),lit=value=>({op:"literal",value}),v=name=>({op:"var",name});
let shared=v("arg.x");
for(let n=1;n<=depth;n++)shared=op("add",op("mul",shared,lit(n+1)),lit(n));
const tasks=Array.from({length:count},(_,i)=>{
  const definition=compileNativeTask(program,[{function:i%2?"f":"g",ensures:[op("eq",v("after.result"),op("add",shared,lit(i+depth+100)))]}]);
  return {kind:"task",id:nativeTaskId(i,definition.baseline,definition.goalsHash),revision:i,baseline:definition.baseline,
    goalsHash:definition.goalsHash,goals:definition.goals};
});
assert.equal(new Set(tasks.map(t=>t.goalsHash)).size,count);
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
function run(mode,round){
  const directory=path.join(root,mode+"-"+round),config={...options,deduplicateExpressions:mode==="pooled"};
  let start=performance.now(),memory=openNativeAgentMemory(directory,config);
  for(const record of tasks)assert.equal(memory.putTask(record),record.id);
  const storage=memory.storage(),writeMs=performance.now()-start;memory.close();
  memory=openNativeAgentMemory(directory,config);
  try{
    start=performance.now();assert.equal(memory.list({limit:0}).total,count);const replayMs=performance.now()-start;
    const fragments=memory.fragmentStats();start=performance.now();
    let n=0;for(const record of memory.records()){
      assert.deepEqual(record,tasks[n++]);
      assert.equal(restoreNativeTask(program,record.goals,record.goalsHash).goalsHash,record.goalsHash);
    }
    assert.equal(n,count);
    return {storage,fragments,writeMs,replayMs,readRestoreMs:performance.now()-start};
  }finally{memory.close();}
}
try{
  const runs={whole:[],pooled:[]};
  for(let i=0;i<repeats;i++)for(const mode of i%2?["pooled","whole"]:["whole","pooled"])runs[mode].push(run(mode,i));
  console.log(JSON.stringify({count,depth,repeats,sample:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,v[0]])),
    medianMs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,Object.fromEntries(["writeMs","replayMs","readRestoreMs"].map(m=>[m,median(v.map(r=>r[m]))]))])),
    scope:"Distinct compiled task goal fingerprints with a common nested affine expression; same journal, physical packing and exact logical validation. Checkpoints disabled. Preparation/compilation untimed, storage includes journal records but not directory metadata. Read restoration recompiles every historical task independently. No inference, solver or production throughput claims."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}

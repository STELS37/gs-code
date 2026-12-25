// Compare identical committed histories and sparse historical task reads
// with whole-record inflation or independently compressed object pages.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {nativeTaskId} from "../src/native-agent-memory.mjs";
import {readNativeJournalRecord} from "../src/native-journal-pack.mjs";

const functions=Number(process.argv[2]??192),count=Number(process.argv[3]??16),depth=Number(process.argv[4]??48),
  repeats=Number(process.argv[5]??3),layout=process.argv[6]??"sealed";
if(!Number.isSafeInteger(functions)||functions<1||!Number.isSafeInteger(count)||count<1||count>functions||
  !Number.isSafeInteger(depth)||depth<2||depth>96||!Number.isSafeInteger(repeats)||repeats<1||
  !["sealed","genesis"].includes(layout))throw new Error("Expected function/task counts, depth 2..96, repeats, sealed or genesis");
const root=mkdtempSync(path.join(tmpdir(),"gs-object-pages-bench-"));
const op=(name,...args)=>({op:name,args}),v=name=>({op:"var",name}),lit=value=>({op:"literal",value});
const constants=Array.from({length:functions},(_,i)=>{
  const start=100000+i*(depth+1);let source=String(start),tree=lit(start);
  for(let n=1;n<=depth;n++){source="("+source+" + "+(start+n)+")";tree=op("add",tree,lit(start+n));}
  return {source,tree};
});
const program=compileNative(constants.map(({source},i)=>"fn f"+i+"(x:int)->int ensures result>=x = x+"+source+";").join("\n"));
const small=compileNative("fn f0(x:int)->int ensures result>=x = x;"),revision=layout==="sealed"?1:0;
const selected=Array.from({length:count},(_,i)=>Math.floor((i+0.5)*functions/count));
const tasks=selected.map(i=>{
  const d=compileNativeTask(program,[{function:"f"+i,ensures:[op("eq",v("after.result"),op("add",v("arg.x"),constants[i].tree))]}]);
  return {kind:"task",id:nativeTaskId(revision,d.baseline,d.goalsHash),revision,baseline:d.baseline,goalsHash:d.goalsHash,goals:d.goals};
});
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
function run(mode,round){
  const directory=path.join(root,mode+"-"+round),config={objectPages:mode==="paged",indexCheckpoints:false};
  let store=openNativeStore(directory,config),memory,storage;
  const buildStarted=performance.now();
  store.initialize(revision===1?small:program);
  if(revision===1){
    store.commit(0,program);store.commit(1,small);
    for(let n=3;n<=32;n++)store.commit(n-1,small);
  }
  const buildMs=performance.now()-buildStarted;
  const record=readNativeJournalRecord(path.join(directory,"commits",String(revision).padStart(16,"0")+".json"),revision);
  const logicalProgramBytes=Buffer.byteLength(JSON.stringify(record));
  let start=performance.now();memory=store.agentMemory();
  for(const task of tasks)assert.equal(memory.putTask(task),task.id);
  const writeMs=performance.now()-start;
  storage=store.storage();store.close();
  start=performance.now();store=openNativeStore(directory,config);
  const openMs=performance.now()-start;
  try{
    memory=store.agentMemory();start=performance.now();
    assert.equal(memory.list({limit:0}).total,count);
    const replayMs=performance.now()-start,fragments=memory.fragmentStats(),replay=fragments.lastReplay;
    assert.ok(fragments.expressions.programReferences>0);
    if(mode==="paged"){assert.ok(replay.programPageReads>0);assert.equal(replay.programReads,undefined);}
    else assert.ok(replay.programReads>0);
    // Every get has a fresh bounded context, as in ordinary independent
    // agent task retrieval. Do not include recompilation in this timer.
    start=performance.now();const restored=tasks.map(t=>memory.get(t.id));
    const readMs=performance.now()-start;
    for(let i=0;i<count;i++){
      assert.deepEqual(restored[i],tasks[i]);
      assert.equal(restoreNativeTask(program,restored[i].goals,restored[i].goalsHash).goalsHash,tasks[i].goalsHash);
    }
    start=performance.now();assert.equal(store.checkout(revision).program.semanticHash,program.semanticHash);
    const checkoutMs=performance.now()-start;
    return {buildMs,writeMs,openMs,replayMs,readMs,checkoutMs,logicalProgramBytes,
      programObjects:record.payload.objects.length,storage:storage.program,agentMemory:storage.agentMemory,
      references:fragments.expressions.programReferences,replay,
      inflatedProgramBytes:mode==="paged"?replay.programPageRawBytes:replay.programReads*logicalProgramBytes,
      combinedAllocatedBytes:storage.program.allocatedBytes+storage.agentMemory.allocatedBytes};
  }finally{store.close();}
}
try{
  const runs={whole:[],paged:[]};
  for(let i=0;i<repeats;i++)for(const mode of i%2?["paged","whole"]:["whole","paged"])runs[mode].push(run(mode,i));
  console.log(JSON.stringify({functions,count,depth,repeats,layout,semanticHash:program.semanticHash,
    sample:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,v[0]])),
    medianMs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,Object.fromEntries(
      ["buildMs","writeMs","openMs","replayMs","readMs","checkoutMs"].map(m=>[m,median(v.map(r=>r[m]))]))])),
    scope:"Identical typed goals and logical program history, with exact program and task restoration checked. Both use packed journals; only large program record physical representation differs. Checkpoints disabled. Warm local filesystem; alternating runs. Inflated bytes count decoded program payloads during memory replay (whole record estimate excludes final newline, paged count includes object-array bytes only). Independent get time excludes recompilation. Allocated journal blocks exclude directory metadata and proof caches."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}

// Compare the same committed program and distinct durable goals, with
// ordinary memory-subgraph sharing or program-object sharing. No solver
// or model calls; all task definitions are compiled/restored by GS Code.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask,restoreNativeTask} from "../src/native-proof.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {nativeTaskId} from "../src/native-agent-memory.mjs";
const count=Number(process.argv[2]??128),depth=Number(process.argv[3]??24),repeats=Number(process.argv[4]??3);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(depth)||depth<2||depth>96||
  !Number.isSafeInteger(repeats)||repeats<1)throw new Error("Expected positive count/repeats and depth 2..96");
const root=mkdtempSync(path.join(tmpdir(),"gs-shared-expression-bench-"));
const op=(name,...args)=>({op:name,args}),v=name=>({op:"var",name}),lit=value=>({op:"literal",value});
const constants=Array.from({length:count},(_,i)=>{
  const start=100000+i*(depth+1);
  let source=String(start),tree=lit(start);
  for(let n=1;n<=depth;n++){
    source="("+source+" + "+(start+n)+")";tree=op("add",tree,lit(start+n));
  }
  return {source,tree};
});
const program=compileNative(constants.map(({source},i)=>"fn f"+i+"(x:int)->int ensures result>=x = x+"+source+";").join("\n"));
const tasks=constants.map(({tree},i)=>{
  const definition=compileNativeTask(program,[{function:"f"+i,ensures:[op("eq",v("after.result"),op("add",v("arg.x"),tree))]}]);
  return {kind:"task",id:nativeTaskId(0,definition.baseline,definition.goalsHash),revision:0,baseline:definition.baseline,
    goalsHash:definition.goalsHash,goals:definition.goals};
});
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
function run(mode,round){
  const directory=path.join(root,mode+"-"+round),config={shareProgramExpressions:mode==="shared",indexCheckpoints:false};
  let store=openNativeStore(directory,config),memory;
  store.initialize(program);
  let start=performance.now();
  memory=store.agentMemory();
  for(const record of tasks)assert.equal(memory.putTask(record),record.id);
  const writeMs=performance.now()-start,storage=store.storage();store.close();
  start=performance.now();store=openNativeStore(directory,config);
  const openMs=performance.now()-start;
  try{
    memory=store.agentMemory();start=performance.now();
    assert.equal(memory.list({limit:0}).total,count);
    const replayMs=performance.now()-start,fragments=memory.fragmentStats();
    start=performance.now();let n=0;
    for(const record of memory.records()){
      assert.deepEqual(record,tasks[n++]);
      assert.equal(restoreNativeTask(program,record.goals,record.goalsHash).goalsHash,record.goalsHash);
    }
    assert.equal(n,count);
    return {storage,fragments,writeMs,openMs,replayMs,readRestoreMs:performance.now()-start,
      combinedAllocatedBytes:storage.program.allocatedBytes+storage.agentMemory.allocatedBytes+
        storage.program.indexCheckpoint.allocatedBytes+storage.agentMemory.indexCheckpoint.allocatedBytes};
  }finally{store.close();}
}
try{
  const runs={memory:[],shared:[]};
  for(let i=0;i<repeats;i++)for(const mode of i%2?["shared","memory"]:["memory","shared"])runs[mode].push(run(mode,i));
  console.log(JSON.stringify({count,depth,repeats,sample:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,v[0]])),
    medianMs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,Object.fromEntries(["writeMs","openMs","replayMs","readRestoreMs"].map(m=>[m,median(v.map(r=>r[m]))]))])),
    scope:"Each distinct compiled task references a different large constant expression already present in one committed program. Both modes use ordinary semantic memory sharing and automatic journal packing. Only program-object references differ. Program creation and compilation untimed; memory replay and independent restoration of every logical task measured. Filesystem allocation includes both journals and derived index files, not directory metadata or proof caches. No solver or model inference measurements."},null,2));
}finally{rmSync(root,{recursive:true,force:true});}

// Measure the same native graph history with full replay and its derived index.
// Compilation, generation, writes and final checkout verification are untimed.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {openNativeProgramJournal} from "../src/native-program-journal.mjs";
const count=Number(process.argv[2]??512),revisions=Number(process.argv[3]??128),repeats=Number(process.argv[4]??5);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(revisions)||revisions<32||
  !Number.isSafeInteger(repeats)||repeats<1)throw new Error("Expected positive function/repeat counts and at least 32 revisions");
const root=mkdtempSync(path.join(tmpdir(),"gs-program-index-bench-")),directory=path.join(root,"project");
const values=Array.from({length:count},(_,i)=>i),hashes=[];
const make=()=>compileNative(values.map((v,i)=>"fn f"+i+"(x:int) -> int ensures result >= x = x+"+v+";").join("\n"),{schema:nativeGraphSchema});
const options={indexCheckpointMinRecords:32};
let store;
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
try{
  store=openNativeProgramJournal(directory,{...options,indexCheckpoints:false});
  let p=make();store.initialize(p);hashes.push(p.semanticHash);
  for(let n=1;n<=revisions;n++){
    values[(n-1)%count]=count+n;p=make();store.commit(n-1,p);hashes.push(p.semanticHash);
  }
  const expected=store.stats();store.close();store=undefined;
  function run(enabled){
    const start=performance.now(),s=openNativeProgramJournal(directory,{...options,indexCheckpoints:enabled});
    try{
      const stats=s.stats(),openedMs=performance.now()-start;
      assert.deepEqual(stats,expected);
      const index=s.storage();
      const checkStarted=performance.now();
      assert.equal(s.head().program.semanticHash,hashes[revisions]);
      const headMs=performance.now()-checkStarted;
      for(const n of [0,Math.floor(revisions/2),revisions])assert.equal(s.checkout(n).program.semanticHash,hashes[n]);
      return {openedMs,headMs,storage:index.program,index:index.programIndex};
    }finally{s.close();}
  }
  const build=run(true),runs={replay:[],recovered:[]};
  for(let i=0;i<repeats;i++)for(const mode of i%2?["recovered","replay"]:["replay","recovered"])
    runs[mode].push(run(mode==="recovered"));
  if(build.index.recovery?.status==="created")for(const r of runs.recovered){
    assert.equal(r.index.recovery.status,"reused");
    assert.equal(r.index.lastReplay.records,revisions%32);
  }
  console.log(JSON.stringify({functions:count,revisions,repeats,objects:expected.objects,build,
    medianMs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,{open:median(v.map(r=>r.openedMs)),decodeHead:median(v.map(r=>r.headMs))}])),
    sample:{replay:runs.replay[0],recovered:runs.recovered[0]},
    scope:"Same local graph journal; warm filesystem cache, alternating reads, exact historical root checks. Index construction separately measured. Open includes journal initialization, genesis and verified prefix or full record replay; head decode is separate. Excludes compiler, edits, proof time and model inference. Checkpoint bytes separate from journal bytes."},null,2));
}finally{store?.close();rmSync(root,{recursive:true,force:true});}

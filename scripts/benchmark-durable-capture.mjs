// Independent-process capture/replay benchmark. An explicit manifest is
// read-only. Without one, use a temporary editable TypeScript workload.
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import assert from "node:assert/strict";
import {engine} from "../src/graph.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";

const [mode,...args]=process.argv.slice(2);
if(mode==="--child"){
  const [manifest,database,identity="merkle"]=args,start=performance.now();
  const store=openSnapshotStore(database);
  try{
    const session=engine.createCaptureSession({identity,immutableSnapshots:true,snapshotStore:store});
    const result=session.captureAccess(manifest);
    console.log(JSON.stringify({pid:process.pid,ms:performance.now()-start,
      snapshot:result.access.snapshotHash,summary:result.access.summary,analysis:result.analysis,storage:store.stats()}));
  }finally{store.close();}
}else if(mode==="--cold"){
  const start=performance.now(),captured=engine.captureManifest(args[0],{identity:args[2]??"merkle"});
  console.log(JSON.stringify({pid:process.pid,ms:performance.now()-start,snapshot:captured.graph.snapshotHash}));
}else{
  const identity=mode==="--fragment"?"fragment":"merkle";
  const target=mode==="--fragment"?args[0]:mode;
  if(args.length>(mode==="--fragment"?1:0))throw Error("Usage: benchmark-durable-capture.mjs [--fragment] [manifest]");
  const dir=mkdtempSync(path.join(tmpdir(),"gs-durable-benchmark-")),db=path.join(dir,"snapshots.db");
  try{
    const manifest=target?path.resolve(target):path.join(dir,"gs-code.json");
    let edited;
    if(!target){
      const files=Array.from({length:60},(_,i)=>"m"+i+".ts");
      const source=i=>Array.from({length:60},(_,j)=>
        "export function f"+j+"(x:bigint){const a=x+"+i+"n;return a+"+j+"n;}").join("\n");
      for(let i=0;i<files.length;i++)writeFileSync(path.join(dir,files[i]),source(i));
      writeFileSync(path.join(dir,"tsconfig.json"),JSON.stringify({compilerOptions:{target:"ES2022",strict:true,types:[]},files}));
      writeFileSync(manifest,JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
      edited=()=>writeFileSync(path.join(dir,files[59]),source(59).replace("return a+0n","return a+100n"));
    }
    const child=(phase)=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),phase,manifest,db,identity],
      {encoding:"utf8",maxBuffer:4*1024*1024}));
    const initial=child("--child"),replay=child("--child");
    assert.equal(initial.snapshot,replay.snapshot);assert.ok(replay.analysis.persistentCapture.hit);
    assert.equal(replay.analysis.analyzed,0);assert.equal(replay.storage.objectsRead,1);
    const report={schema:"gs-code/durable-capture-benchmark-v1",identity,initial,replay,
      replaySpeedup:initial.ms/replay.ms};
    if(edited){
      edited();
      report.edited=child("--child");report.cold=child("--cold");
      assert.equal(report.edited.snapshot,report.cold.snapshot);
      assert.equal(report.edited.analysis.providerDetails[0].reusedSemanticFiles,59);
      assert.equal(report.edited.analysis.providerDetails[0].analyzedSemanticFiles,1);
      if(identity==="fragment"){
        assert.equal(report.edited.analysis.persistentSnapshot.reusedFragments,59);
        assert.equal(report.edited.storage.objectsRead,2);
      }
    }
    console.log(JSON.stringify({...report,parity:true},null,2));
  }finally{rmSync(dir,{recursive:true,force:true});}
}

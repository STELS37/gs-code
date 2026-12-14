// Run capture and cold read in separate processes; never retain a benchmark
// database in the project. Only exact pinned query results are compared.
import {mkdtempSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import assert from "node:assert/strict";
import {engine} from "../src/graph.mjs";
import {createAgentIndex} from "../src/agent-index.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {hashObject} from "../src/snapshot.mjs";
const [mode,...args]=process.argv.slice(2);
const options=query=>({query,context:{count:1,depth:1,limit:4,sourceChars:300}});
const run=(file,snapshot,query)=>{
  const t=performance.now(),store=openSnapshotStore(file);
  try{
    const index=createAgentIndex({access:store.open(snapshot)});
    const reopenMs=performance.now()-t,openStats=store.stats();
    const q=performance.now(),result=index.find(options(query)),queryMs=performance.now()-q;
    const stats=store.stats();
    return {reopenMs,queryMs,receipt:hashObject(result),matches:result.total,
      openObjects:openStats.objectsRead,objectsRead:stats.objectsRead,
      rawBytesRead:stats.rawBytesRead,storedBytesRead:stats.storedBytesRead,
      cachedBytes:stats.cachedBytes,heapUsed:process.memoryUsage().heapUsed,rss:process.memoryUsage().rss};
  }finally{store.close();}
};
if(mode==="--cold"){
  console.log(JSON.stringify(run(...args)));
}else{
  if(!mode||args.length>1)throw Error("Usage: benchmark-snapshot-store.mjs manifest [exact-symbol]");
  const dir=mkdtempSync(path.join(tmpdir(),"gs-snapshot-benchmark-")),file=path.join(dir,"snapshot.db");
  try{
    const t=performance.now(),captured=engine.captureManifest(path.resolve(mode)),captureMs=performance.now()-t;
    const index=createAgentIndex(captured);
    const query=args[0]??captured.graph.nodes.find(n=>n.category==="function")?.name;
    if(!query)throw Error("No function found; provide an exact symbol name");
    const expected=index.find(options(query));
    if(!expected.total)throw Error("No matching symbol: "+query);
    let saved,saveMs,stats;
    const store=openSnapshotStore(file);
    try{
      const t=performance.now();saved=store.save(captured);saveMs=performance.now()-t;stats=store.stats();
    }finally{store.close();}
    const cold=JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),"--cold",file,saved.snapshot,query],{encoding:"utf8"}));
    assert.equal(cold.receipt,hashObject(expected),"Cold query differs from resident query");
    console.log(JSON.stringify({snapshot:saved.snapshot,query,captureMs,saveMs,records:saved.records,blocks:saved.blocks,
      databaseBytes:statSync(file).size,storage:stats,cold,parity:true},null,2));
  }finally{rmSync(dir,{recursive:true,force:true});}
}

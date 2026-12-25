// Compare physical encodings of the SAME verified logical journal.
// No proof cache or directory metadata is counted as a journal payload.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {openNativeJournal} from "../src/native-journal.mjs";
import {hashObject} from "../src/snapshot.mjs";

const count=Number(process.argv[2]??1024),repeats=Number(process.argv[3]??3);
if(!Number.isSafeInteger(count)||count<32||!Number.isSafeInteger(repeats)||repeats<1)
  throw new Error("Expected at least 32 records and positive repeats");
const dir=mkdtempSync(path.join(tmpdir(),"gs-journal-packing-bench-"));
const opts={kind:"benchmark",identity:hashObject("gs-code/journal-packing-benchmark-v1")};
const payload=i=>({kind:"handoff",revision:i,baseline:hashObject(["baseline",i]),
  candidate:hashObject(["candidate",i]),taskId:hashObject(["task",i]),
  operations:[{kind:"replace-expression",target:{function:"f"+i%64,section:"body",path:[1]},
    expectedNode:hashObject(["node",i]),expression:{op:"literal",value:i}}]});
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
function run(mode,round){
  const root=path.join(dir,mode+"-"+round);
  const j=openNativeJournal(root,{...opts,initial:{schema:"benchmark"},autoCompact:mode==="packed"});
  let head=j.genesis;const hashes=[head.recordHash],samples=[];
  const t=performance.now();
  for(let i=1;i<=count;i++){
    const input=payload(i),start=performance.now();
    head=j.append(head,input);samples.push(performance.now()-start);hashes.push(head.recordHash);
  }
  const appendMs=performance.now()-t,storage=j.storage();
  const opened=performance.now(),fresh=openNativeJournal(root,opts);
  const openMs=performance.now()-opened;
  let cursor=fresh.genesis;const sequential=performance.now();
  for(let i=1;i<=count;i++){
    const entry=fresh.next(cursor);
    assert.equal(entry.recordHash,hashes[i]);cursor=fresh.cursor(entry);
  }
  assert.equal(fresh.next(cursor),undefined);
  const sequentialReadMs=performance.now()-sequential,random=performance.now();
  let state=12345;
  for(let i=0;i<count;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    const n=1+state%count,entry=fresh.read(n);
    assert.equal(entry.recordHash,hashes[n]);
    assert.deepEqual(entry.payload,payload(n));
  }
  const randomReadMs=performance.now()-random;
  const sorted=samples.slice().sort((a,b)=>a-b);
  return {mode,headHash:head.recordHash,storage,appendMs,medianAppendMs:median(samples),
    p95AppendMs:sorted[Math.ceil(sorted.length*.95)-1],maxAppendMs:sorted.at(-1),openMs,sequentialReadMs,randomReadMs};
}
try{
  const runs={plain:[],packed:[]};
  for(let i=0;i<repeats;i++)for(const mode of i%2?["packed","plain"]:["plain","packed"])
    runs[mode].push(run(mode,i));
  const hashes=new Set(Object.values(runs).flat().map(r=>r.headHash));assert.equal(hashes.size,1);
  const metrics=["appendMs","medianAppendMs","p95AppendMs","maxAppendMs","openMs","sequentialReadMs","randomReadMs"];
  console.log(JSON.stringify({count,repeats,headHash:[...hashes][0],storage:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,v[0].storage])),
    medianMs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,Object.fromEntries(metrics.map(m=>[m,median(v.map(r=>r[m]))]))])),
    runs,scope:"Synthetic sparse handoff journal records; identical logical contents and hashes. Warm filesystem cache, same host, alternating order. Append includes fsync and automatic compaction; reads include record hash validation, random reads also compare original payload. File blocks exclude directory metadata and proof cache."},null,2));
}finally{rmSync(dir,{recursive:true,force:true});}

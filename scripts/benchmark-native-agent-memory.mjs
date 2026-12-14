import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {mkdtempSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative} from "../src/native-language.mjs";
import {openNativeStore} from "../src/native-store.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
const count=Number(process.argv[2]??1000);
if(!Number.isSafeInteger(count)||count<1)throw new Error("Expected positive function count");
const root=mkdtempSync(path.join(tmpdir(),"gs-memory-bench-")),directory=path.join(root,"project");
const source=Array.from({length:count},(_,i)=>"fn f"+i+"(x:int) -> int ensures result >= x = x+"+(i+1)+";").join("\n");
const program=compileNative(source),name="f"+(count-1);
const store=openNativeStore(directory);store.initialize(program);store.close();
const target={function:name,section:"body",path:[1]};
const goals=[{function:name,ensures:[{op:"eq",args:[{op:"var",name:"after.result"},{op:"add",args:[{op:"var",name:"before.result"},{op:"literal",value:1}]}]}]}];
const open=()=>createNativeEditSession({store:openNativeStore(directory)});
let a,b;
try{
 let t=performance.now();a=await open();const firstOpenMs=performance.now()-t;
 const task=await a.defineTask({expectedRevision:0,goals});
 const node=await a.inspect({expectedRevision:0,target});
 t=performance.now();const preview=await a.preview({expectedRevision:0,taskId:task.taskId,
  operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"literal",value:count+1}}]});
 const previewMs=performance.now()-t;
 t=performance.now();const handoff=await a.checkpoint({expectedRevision:0,id:preview.id});const checkpointMs=performance.now()-t;
 const candidate=await a.export({expectedRevision:0,id:preview.id});
 const irBytes=Buffer.byteLength(JSON.stringify(candidate.program));
 const memoryDirectory=path.join(directory,"agent-memory","commits");
 const files=readdirSync(memoryDirectory).filter(n=>n.endsWith(".json")&&n!=="0000000000000000.json");
 const memoryBytes=files.reduce((sum,n)=>sum+statSync(path.join(memoryDirectory,n)).size,0);
 await a.close();a=undefined;
 t=performance.now();b=await open();const restartOpenMs=performance.now()-t;
 const initialReport=await b.status({limit:0});
 t=performance.now();const resumed=await b.resume({expectedRevision:0,handoffId:handoff.handoffId,limit:0});
 const resumeMs=performance.now()-t;
 assert.equal(resumed.semanticHash,preview.semanticHash);
 assert.equal(resumed.taskGoals.status,"proven");assert.equal(resumed.checked,0);
 assert.equal(resumed.taskGoals.checked,0);assert.equal(resumed.behaviorImpact.checked,0);
 assert.equal(initialReport.verification.checked,0);
 assert.equal(handoff.operationCount,1);
 console.log(JSON.stringify({functions:count,sourceBytes:Buffer.byteLength(source),candidateIRBytes:irBytes,
  taskAndHandoffBytes:memoryBytes,memoryRecords:files.length,editOperations:handoff.operationCount,
  proofObligations:{restart:initialReport.verification.checked,resumeContracts:resumed.checked,
    resumeGoals:resumed.taskGoals.checked,resumeBehavior:resumed.behaviorImpact.checked},
  timingsMs:{firstOpen:firstOpenMs,preview:previewMs,checkpoint:checkpointMs,restartOpen:restartOpenMs,resume:resumeMs},
  scope:"Synthetic local native project; shared default proof memo; separate sessions in one process. File bytes include journal envelopes for two semantic memory records, excluding base program, genesis and disposable proof cache. Not a disk-allocation or token benchmark."},null,2));
}finally{await a?.close();await b?.close();rmSync(root,{recursive:true,force:true});}

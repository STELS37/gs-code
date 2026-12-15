import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,statSync,readFileSync,writeFileSync,renameSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createInterface} from "node:readline";
import {openNativeStateStore} from "../src/native-state-store.mjs";
import {openNativeStateBlocks} from "../src/native-state-blocks.mjs";
import {readNativeStateBlockFile} from "../src/native-state-block-pack.mjs";
import {nativeSequenceAt,persistentNativeSequence} from "../src/native-persistent-sequence.mjs";

const model="state keys:ints; state total:int; invariant before.total >= 0; "+
  "op edit(i:int,v:int) set keys = ints_set(before.keys,arg.i,arg.v); "+
  "op total_set(n:int) set total = arg.n;";
const open=dir=>openNativeStateStore(dir,model,{backend:"tree"});
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-state-maintenance-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const initial=n=>({keys:Array.from({length:n},(_,i)=>String(i)),total:"0"});
const request=(head,operation,args)=>({expectedRevision:head.revision,expectedStateHash:head.stateHash,operation,arguments:args});
const namePattern=/^[a-f0-9]{64}\.json$/;
const names=dir=>readdirSync(dir).filter(n=>namePattern.test(n));
const inode=file=>{const s=statSync(file,{bigint:true});return s.dev+":"+s.ino;};

test("checkpoint packs exact reachable history, reclaims orphan blocks and preserves old live readers",t=>{
  const dir=fixture(t),writer=open(dir),reader=open(dir),blockDir=path.join(dir,"state-blocks");
  const orphan=openNativeStateBlocks(blockDir);
  try{
    writer.initialize(initial(100000));
    const historical=reader.typedSnapshot();
    const before=writer.typedSnapshot();
    let latest=writer.apply(request(before,"edit",{i:99998,v:-7}),{typed:true});
    for(let i=1;i<=33;i++)latest=writer.apply(request(latest,"total_set",{n:i}),{typed:true});
    const candidate=persistentNativeSequence(Array.from({length:1500},(_,i)=>-1000000n-BigInt(i)));
    const abandoned=orphan.persist(candidate);
    assert.ok(existsSync(path.join(blockDir,abandoned.hash+".json")));
    const privateStage=".stage-00000000-0000-4000-8000-000000000001";
    writeFileSync(path.join(blockDir,privateStage),"interrupted publication");
    const checkpoint=writer.checkpoint(),report=checkpoint.maintenance;
    assert.equal(report.status,"maintained");
    assert.equal(checkpoint.stateHash,latest.stateHash);
    assert.equal(report.historyRecords,35);
    assert.equal(report.reclaimedBlocks,3);
    assert.equal(report.reclaimedStages,1);
    assert.ok(!existsSync(path.join(blockDir,abandoned.hash+".json")));
    assert.ok(!existsSync(path.join(blockDir,privateStage)));
    assert.equal(report.after.entries,report.reachableBlocks);
    assert.ok(report.after.physicalFiles<=3);
    assert.ok(report.after.allocatedBytes<report.before.allocatedBytes/2);
    assert.ok(report.journalStorage.after.physicalFiles<report.journalStorage.before.physicalFiles);
    assert.equal(nativeSequenceAt(historical.state.keys,99998),99998n);
    const current=reader.typedSnapshot();
    assert.equal(current.stateHash,latest.stateHash);
    assert.equal(nativeSequenceAt(current.state.keys,99998),-7n);
    assert.equal(current.state.total,33n);
    assert.ok(reader.storageMetrics().packedReads>0);
    const recovered=orphan.persist(candidate);
    assert.equal(recovered.hash,abandoned.hash);
    assert.ok(existsSync(path.join(blockDir,abandoned.hash+".json")));
    const cleanup=writer.maintain({pack:false});
    assert.equal(cleanup.reclaimedBlocks,3);
    const again=writer.maintain();
    assert.equal(again.packedBlocks,0);
    assert.equal(again.reclaimedBlocks,0);
    assert.deepEqual(again.before,again.after);
    assert.equal(writer.audit().status,"verified");
    const cold=open(dir);
    try{
      assert.equal(cold.typedSnapshot().stateHash,latest.stateHash);
      assert.equal(cold.storageMetrics().readNodes,0);
      assert.equal(nativeSequenceAt(cold.typedSnapshot().state.keys,99998),-7n);
      const metrics=cold.storageMetrics();
      assert.ok(metrics.packedReads<=4&&metrics.packedReads>0);
      t.diagnostic(JSON.stringify({blockStorageBefore:report.before,blockStorageAfter:report.after,
        journalBefore:report.journalStorage.before,journalAfter:report.journalStorage.after,
        reclaimedBlocks:report.reclaimedBlocks,packedBlocks:report.packedBlocks,coldPackedLookup:metrics}));
      const next=cold.apply(request(latest,"edit",{i:99997,v:-8}),{typed:true});
      assert.equal(next.revision,35);
      assert.equal(nativeSequenceAt(next.state.keys,99997),-8n);
      assert.ok(cold.storageMetrics().hashedCells<=1024);
    }finally{cold.close();}
  }finally{orphan.close();reader.close();writer.close();}
});
test("partial pack replacement resumes without duplicate data; a damaged frame fails independent audit",t=>{
  const dir=fixture(t),writer=open(dir),blockDir=path.join(dir,"state-blocks");
  try{
    writer.initialize(initial(10000));
    const maintained=writer.checkpoint().maintenance;
    assert.equal(maintained.status,"maintained");assert.ok(maintained.packedBlocks>1);
    const entries=names(blockDir),group=entries.filter(n=>statSync(path.join(blockDir,n)).nlink>1);
    assert.ok(group.length>1);
    const target=path.join(blockDir,group[0]),key=group[0].slice(0,-5),original=readFileSync(target),
      shared=inode(target),raw=readNativeStateBlockFile(target,key).raw,temp=path.join(blockDir,".test-replace");
    writeFileSync(temp,raw);renameSync(temp,target);
    assert.notEqual(inode(target),shared);
    const resumed=writer.maintain();
    assert.ok(resumed.recoveredLinks>=1);
    assert.equal(inode(target),shared);
    assert.equal(resumed.packedBlocks,0);
    const corrupted=Buffer.from(original),count=corrupted.readUInt32LE(8);
    let offset;
    for(let i=0;i<count;i++){
      const row=16+i*56;
      if(corrupted.toString("hex",row,row+32)===key){offset=Number(corrupted.readBigUInt64LE(row+32));break;}
    }
    assert.ok(offset!==undefined);
    corrupted[offset]^=0xff;writeFileSync(temp,corrupted);renameSync(temp,target);
    assert.throws(()=>writer.audit(),/state pack|identity mismatch/);
    assert.throws(()=>writer.maintain(),/state pack|identity mismatch/);
    writeFileSync(temp,original);renameSync(temp,target);
    assert.equal(writer.audit().status,"verified");
  }finally{writer.close();}
});
const intentUrl=new URL("../src/native-state-intent.mjs",import.meta.url).href;
const storeUrl=new URL("../src/native-state-store.mjs",import.meta.url).href;
function worker(code,args){
  const child=spawn(process.execPath,["--input-type=module","-e",code,...args],{stdio:["pipe","pipe","pipe"]});
  let stderr="";
  child.stderr.on("data",chunk=>{stderr+=chunk;});
  const lines=createInterface({input:child.stdout}),messages=[];
  lines.on("line",line=>messages.push(JSON.parse(line)));
  const exited=once(child,"exit");
  const next=async i=>{
    if(messages.length<=i)await Promise.race([new Promise((resolve,reject)=>{
      const handler=()=>{if(messages.length>i){lines.off("line",handler);resolve();}};
      lines.on("line",handler);
      child.once("error",reject);
    }),exited.then(()=>{if(messages.length<=i)throw Error("worker exited: "+stderr);})]);
    return messages[i];
  };
  return {child,next,exited,async stop(){if(child.exitCode===null&&child.signalCode===null)child.kill("SIGKILL");await exited;lines.close();}};
}
const intentWorker=[
  "import {acquireNativeStateIntent} from "+JSON.stringify(intentUrl)+";",
  'const intent=acquireNativeStateIntent(process.argv[1],process.argv[2]);',
  'console.log(JSON.stringify({status:intent.status}));',
  'if(intent.status==="acquired")process.stdin.resume();'
].join("\n");
test("live cross-process intents exclude collection and publication; crashed owners are reaped", {timeout:20000},async t=>{
  const dir=fixture(t),store=open(dir),intents=path.join(dir,"state-intents");
  try{
    store.initialize(initial(2048));const before=store.typedSnapshot();
    const writer=worker(intentWorker,[intents,"writer"]);
    try{
      assert.equal((await writer.next(0)).status,"acquired");
      const blocked=store.maintain();
      assert.equal(blocked.status,"busy");assert.equal(blocked.writers,1);
      assert.equal(store.typedSnapshot().revision,0);
    }finally{await writer.stop();}
    const recovered=store.maintain();
    assert.equal(recovered.status,"maintained");assert.equal(recovered.reapedIntents,1);
    const collector=worker(intentWorker,[intents,"collector"]);
    try{
      assert.equal((await collector.next(0)).status,"acquired");
      assert.throws(()=>store.apply(request(before,"edit",{i:2,v:3}),{typed:true}),/maintenance in progress/);
      assert.equal(store.typedSnapshot().revision,0);
      assert.equal(store.maintain().status,"busy");
    }finally{await collector.stop();}
    const after=store.apply(request(before,"edit",{i:2,v:3}),{typed:true});
    assert.equal(after.revision,1);assert.equal(nativeSequenceAt(after.state.keys,2),3n);
    assert.equal(readdirSync(intents).filter(n=>!n.startsWith("reader-")).length,0);
  }finally{store.close();}
});
test("two process publishers retain one atomic winner and collect abandoned candidates",{timeout:20000},async t=>{
  const dir=fixture(t),store=open(dir);
  try{
    store.initialize(initial(10000));
    const code=[
      "import {openNativeStateStore} from "+JSON.stringify(storeUrl)+";",
      "const store=openNativeStateStore(process.argv[1],"+JSON.stringify(model)+',{backend:"tree"});',
      'const head=store.typedSnapshot();',
      'console.log(JSON.stringify({ready:true,revision:head.revision}));',
      'process.stdin.once("data",()=>{',
      'try{const result=store.apply({expectedRevision:head.revision,expectedStateHash:head.stateHash,operation:"edit",arguments:{i:process.argv[2],v:process.argv[3]}},{typed:true});',
      'console.log(JSON.stringify({status:result.status,revision:result.revision,stateHash:result.stateHash}));',
      '}catch(error){console.log(JSON.stringify({status:"conflict",message:error.message}));}',
      'finally{store.close();process.stdin.pause();}});'
    ].join("\n");
    const a=worker(code,[dir,"10","-100"]),b=worker(code,[dir,"9000","-900"]);
    try{
      assert.equal((await a.next(0)).revision,0);assert.equal((await b.next(0)).revision,0);
      a.child.stdin.end("go");b.child.stdin.end("go");
      const results=await Promise.all([a.next(1),b.next(1)]);
      assert.equal(results.filter(r=>r.status==="applied").length,1);
      const loser=results.find(r=>r.status==="conflict");
      assert.match(loser.message,/Stale native runtime revision/);
      await Promise.all([a.exited,b.exited]);
      const winner=results.find(r=>r.status==="applied"),head=store.typedSnapshot();
      assert.equal(head.stateHash,winner.stateHash);assert.equal(head.revision,1);
      const report=store.maintain();
      assert.equal(report.status,"maintained");
      assert.equal(report.after.entries,report.reachableBlocks);
      assert.equal(store.audit().status,"verified");
    }finally{await a.stop();await b.stop();}
  }finally{store.close();}
});
test("scalar-only state maintenance has no phantom sequence files",t=>{
  const dir=fixture(t),store=openNativeStateStore(dir,"state n:int; op set_n(v:int) set n = arg.v;",{backend:"tree"});
  try{
    store.initialize({n:"1"});
    const report=store.checkpoint().maintenance;
    assert.equal(report.status,"maintained");assert.equal(report.reachableBlocks,0);
    assert.equal(report.after.entries,0);
  }finally{store.close();}
});

test("cold mixed-order collection proves distinct intervals without a global membership scan",async t=>{
  const {createNativeApplication}=await import("../src/native-application.mjs");
  const source=model.replace("op edit(i:int,v:int)","view entities:ints = state.keys; view count:int = ints_len(state.keys); op edit(i:int,v:int)")+
    '\nscreen "Tree"; value count "Count" view.count; repeat entities "Items" view.entities viewport 480; value key "Key" item.key; end; end;';
  const dir=fixture(t),n=100000,keys=Array.from({length:n},(_,i)=>String(i));
  // Two monotonic runs with disjoint bounds, including a far negative key.
  keys[n-1]="-123";
  const opts={model:source,storePath:dir,stateBackend:"tree",solver:"native"};
  const created=await createNativeApplication({...opts,initialState:{keys,total:"0"}});created.close();
  const app=await createNativeApplication(opts);
  try{
    const start=app.storageMetrics();assert.equal(start.readNodes,0);
    const request={contractHash:app.contract.contractHash,windows:[{id:"entities",start:n-4,count:4,track:["0","-123","99998","99999"]}]};
    const first=app.demand(request);
    assert.deepEqual(first.windows[0],{id:"entities",length:n,start:n-4,keys:keys.slice(-4),
      locations:[["0",0],["-123",n-1],["99998",n-2],["99999",null]]});
    const metrics=app.storageMetrics();
    assert.equal(metrics.distinctProofs,1);
    assert.equal(metrics.distinctProofFallbacks,0);
    assert.ok(metrics.distinctProofCells<=1024);
    assert.ok(metrics.decodedCells<4096);
    app.demand({...request,windows:[{id:"entities",start:0,count:2,track:["-123"]}]});
    assert.equal(app.storageMetrics().distinctProofs,1);
    const duplicate=app.invoke("apply",{contractHash:app.contract.contractHash,expectedRevision:0,expectedStateHash:first.stateHash,
      operation:"edit",arguments:{i:n-1,v:0},response:"presentation",windows:[{id:"entities",start:n-4,count:4,track:["0","-123"]}]});
    assert.equal(duplicate.status,"applied");
    assert.equal(duplicate.snapshot.windows[0].length,n-1);
    assert.deepEqual(duplicate.snapshot.windows[0].keys,keys.slice(n-4,n-1));
    assert.deepEqual(duplicate.snapshot.windows[0].locations,[["0",0],["-123",null]]);
    assert.equal(app.storageMetrics().distinctProofFallbacks,1);
    t.diagnostic(JSON.stringify({logicalKeys:n,decodedCells:metrics.decodedCells,proofCells:metrics.distinctProofCells,
      readNodes:metrics.readNodes,readBytes:metrics.readBytes,duplicateFallback:"exact"}));
  }finally{app.close();}
});

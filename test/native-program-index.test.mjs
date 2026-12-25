import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,readdirSync,unlinkSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {openNativeProgramJournal} from "../src/native-program-journal.mjs";
import {nativeTaskId} from "../src/native-program-journal.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {encodeNativeProgramIndex,restoreNativeProgramIndex,nativeRecoveredLocation,createNativeProgramLocations,createNativeSharedProgramIndexCodec,createNativeHashTupleIndex,createNativeSharedMemoryIndexCodec} from "../src/native-program-index.mjs";

const config={indexCheckpointMinRecords:32};
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-program-index-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
const source=n=>"fn f(x:int) -> int ensures result >= x = x+"+n+";";
const program=n=>compileNative(source(n),{schema:nativeGraphSchema});
const receipt=(revision,candidate,changes={})=>({schema:"gs-code/native-goal-lifecycle-v1",
  parentRevision:revision-1,candidate:candidate.semanticHash,activate:[],retire:[],rechecked:[],...changes});
function build(dir,count=70){
  const programs=[program(1),program(2),program(3)],first=programs[0];
  const goalsHash=hashObject(["test goal"]),taskId=nativeTaskId(0,first.semanticHash,goalsHash);
  const active={taskId,baselineRevision:0,baseline:first.semanticHash,goalsHash,functions:["f"],fingerprint:hashObject("f initial")};
  const handoff=hashObject("one handoff"),retiredHandoff=hashObject("retired handoff"),forgottenHandoff=hashObject("forgotten handoff"),forgottenTask=hashObject("forgotten task"),
    members=[hashObject("composition a"),hashObject("composition b")].sort();
  const accepted={handoffId:handoff,taskId,baselineRevision:0,baseline:first.semanticHash,goalsHash,
    programStatus:"proven",behaviorStatus:"preserved",taskStatus:"proven"};
  const composition={schema:"gs-code/native-composition-receipt-v1",members,method:"structural",
    items:members.map(handoffId=>({handoffId,programStatus:"proven",behaviorStatus:"preserved"}))};
  const history=[first],receipts=[undefined],store=openNativeProgramJournal(dir,config);
  try{
    store.initialize(first);
    for(let n=1;n<=count;n++){
      const p=programs[n===2?1:n>=33?2:0],changes=n===1?{activate:[active]}:
        n===5?{acceptance:accepted}:n===10?{acceptance:composition}:
        n===33?{rechecked:[{taskId,fingerprint:hashObject("f changed") }]}:
        n===23?{schema:"gs-code/native-goal-lifecycle-v4",forgetTasks:[forgottenTask],handoffs:{retire:[],restore:[],forget:[forgottenHandoff]}}:
        n===11||n===67?{schema:"gs-code/native-goal-lifecycle-v2",handoffs:{retire:[retiredHandoff],restore:[]}}:
        n===35?{schema:"gs-code/native-goal-lifecycle-v2",handoffs:{retire:[],restore:[retiredHandoff]}}: {};
      const r=receipt(n,p,changes);
      store.commit(n-1,p,r);history.push(p);receipts.push(r);
    }
    return {history,receipts,taskId,handoff,retiredHandoff,forgottenHandoff,forgottenTask,members,stats:store.stats(),active:store.activeGoals()};
  }finally{store.close();}
}

test("binary derived index preserves first-occurrence locations and ordered receipts",()=>{
  const a=hashObject("a"),b=hashObject("b"),c=hashObject("c"),s=hashObject("semantic"),r={programStatus:"proven"};
  const rows=[{revision:0,root:a,semanticHash:a,objectStart:0,objectCount:2},
    {revision:1,root:b,semanticHash:s,objectStart:2,objectCount:1},
    {revision:2,root:b,semanticHash:s,objectStart:3,objectCount:0}];
  const locations=new Map([[a,nativeRecoveredLocation(0)],[c,1],[b,2]]),receipts=new Map([[2,r]]);
  const raw=encodeNativeProgramIndex(rows,locations,receipts),restored=[];
  restoreNativeProgramIndex(raw,2,(payload,revision,objects,recovered)=>restored.push({payload,revision,objects:[...objects],recovered}));
  assert.deepEqual(restored,[{payload:{root:a,semanticHash:a},revision:0,objects:[a,c],recovered:true},
    {payload:{root:b,semanticHash:s},revision:1,objects:[b],recovered:true},
    {payload:{root:b,semanticHash:s,receipt:r},revision:2,objects:[],recovered:true}]);
  assert.throws(()=>restoreNativeProgramIndex(raw.subarray(0,-1),2,()=>{}),/snapshot dimensions/);
  assert.throws(()=>restoreNativeProgramIndex(raw,3,()=>{}),/snapshot dimensions/);
  const bad=Buffer.from(raw);bad.writeBigUInt64LE(BigInt(raw.length));
  assert.throws(()=>restoreNativeProgramIndex(bad,2,()=>{}),/metadata length/);
  const duplicate=Buffer.from(raw),start=8+Number(raw.readBigUInt64LE(0));
  duplicate.copy(duplicate,start+32,start,start+32);
  assert.throws(()=>restoreNativeProgramIndex(duplicate,2,()=>{}),/duplicate object location/);
});

test("sealed program checkpoint restores roots, receipts and goals and replays only the tail",t=>{
  const dir=fixture(t),expected=build(dir);
  let store=openNativeProgramJournal(dir,config);
  try{
    assert.deepEqual(store.stats(),expected.stats);
    const index=store.storage().programIndex;
    assert.equal(index.recovery.status,"created",JSON.stringify(index));assert.equal(index.recovery.revision,64);
    assert.equal(index.lastReplay.records,70);assert.equal(store.storage().program.indexCheckpoint.files,1);
  }finally{store.close();}
  store=openNativeProgramJournal(dir,config);
  let other;
  try{
    const index=store.storage().programIndex;
    assert.equal(index.recovery.status,"reused");assert.equal(index.lastReplay.restoredRecords,65);
    assert.equal(index.lastReplay.records,6);
    assert.deepEqual(store.activeGoals(),expected.active);
    assert.equal(store.taskReceipts(expected.taskId).items[0].revision,5);
    assert.equal(store.handoffReceipts(expected.handoff).items[0].revision,5);
    assert.deepEqual(store.handoffStates([expected.retiredHandoff]).get(expected.retiredHandoff),
      {state:"retired",retiredRevision:67});
    assert.deepEqual(store.handoffStates([expected.forgottenHandoff]).get(expected.forgottenHandoff),
      {state:"forgotten",forgottenRevision:23});
    assert.deepEqual(store.taskStates([expected.forgottenTask]).get(expected.forgottenTask),{state:"forgotten",forgottenRevision:23});
    assert.equal(store.memoryRetentionRevision(),23);
    assert.deepEqual([...store.firstHandoffReceipts(expected.members,70).keys()],expected.members);
    other=openNativeProgramJournal(dir,config);
    const restored=store.commit(70,expected.history[2],receipt(71,expected.history[2]));
    assert.equal(restored.inserted,0);
    assert.throws(()=>other.commit(70,expected.history[0],receipt(71,expected.history[0])),/Stale native store revision/);
    for(let n=0;n<=70;n++){
      assert.deepEqual(store.checkout(n).program,expected.history[n]);
      assert.deepEqual(store.revisionReceipt(n),expected.receipts[n]);
    }
    for(let n=72;n<=96;n++)store.commit(n-1,expected.history[0],receipt(n,expected.history[0]));
    assert.equal(store.stats().headRevision,96);
  }finally{other?.close();store.close();}
  store=openNativeProgramJournal(dir,config);
  try{
    const index=store.storage().programIndex;
    assert.equal(index.lastReplay.restoredRecords,65);assert.equal(index.lastReplay.records,32);
    assert.equal(index.recovery.status,"created");assert.equal(index.recovery.revision,96);
    assert.equal(store.storage().program.indexCheckpoint.files,1);
    assert.deepEqual(store.head().program,expected.history[0]);
  }finally{store.close();}
  store=openNativeProgramJournal(dir,config);
  try{
    assert.equal(store.storage().programIndex.lastReplay.records,0);
    assert.equal(store.storage().programIndex.lastReplay.restoredRecords,97);
    const p=expected.history[0];store.commit(96,p,receipt(97,p,{retire:[expected.taskId]}));
    assert.equal(store.activeGoals().items.length,0);
  }finally{store.close();}
});

test("damaged optional index falls back to original records and never hides source corruption",t=>{
  const dir=fixture(t);build(dir,64);
  let store=openNativeProgramJournal(dir,config);
  try{assert.equal(store.storage().programIndex.recovery.status,"created");}finally{store.close();}
  const checkpoint=path.join(dir,"checkpoints","0000000000000064.json"),original=readFileSync(checkpoint);
  writeFileSync(checkpoint,"broken optional cache");
  store=openNativeProgramJournal(dir,config);
  try{
    assert.equal(store.stats().headRevision,64);
    const index=store.storage().programIndex;
    assert.equal(index.recovery.status,"rejected");assert.equal(index.lastReplay.records,64);
  }finally{store.close();}
  writeFileSync(checkpoint,original);
  const packed=path.join(dir,"commits",".pack-0000000000000001.bin"),bytes=readFileSync(packed);
  bytes.writeBigUInt64LE(1n,24);writeFileSync(packed,bytes);
  assert.throws(()=>openNativeProgramJournal(dir,config),/Invalid native journal pack index/);
});

test("uneconomic program indexes are not persisted",t=>{
  const dir=fixture(t);build(dir,64);
  const store=openNativeProgramJournal(dir,{...config,indexCheckpointMaxRatio:0.0001});
  try{
    assert.equal(store.stats().headRevision,64);
    assert.equal(store.storage().programIndex.recovery.status,"not-beneficial");
    assert.equal(store.storage().program.indexCheckpoint.files,0);
  }finally{store.close();}
});

test("a derived location is verified before it can suppress a durable object write",t=>{
  const dir=fixture(t);build(dir,64);
  let store=openNativeProgramJournal(dir,config);
  try{assert.equal(store.storage().programIndex.recovery.status,"created");}finally{store.close();}
  const file=path.join(dir,"checkpoints","0000000000000064.json"),checkpoint=JSON.parse(readFileSync(file,"utf8"));
  const raw=inflateRawSync(Buffer.from(checkpoint.payload.compressed,"base64"));
  const graph2=exportNativeProgramGraph(program(2)),graph4=exportNativeProgramGraph(program(4));
  const old=graph2.objects.find(([,obj])=>obj.kind==="expression"&&obj.op==="literal"&&String(obj.value)==="2")?.[0];
  const fake=graph4.objects.find(([,obj])=>obj.kind==="expression"&&obj.op==="literal"&&String(obj.value)==="4")?.[0];
  assert.ok(old&&fake);
  const start=8+Number(raw.readBigUInt64LE(0));
  let found=false;
  for(let offset=start;offset<raw.length;offset+=32){
    if(raw.toString("hex",offset,offset+32)===old){raw.write(fake,offset,32,"hex");found=true;break;}
  }
  assert.ok(found);
  checkpoint.payload.compressed=deflateRawSync(raw).toString("base64");
  const {recordHash,...body}=checkpoint;
  writeFileSync(file,JSON.stringify({...body,recordHash:hashObject(body)}));
  store=openNativeProgramJournal(dir,config);
  try{
    assert.equal(store.storage().programIndex.recovery.status,"reused");
    assert.throws(()=>store.commit(64,program(4),receipt(65,program(4))),/checkpoint object location mismatch|recovered object fingerprint mismatch/);
    assert.equal(store.stats().headRevision,64);
  }finally{store.close();}
});

test("independent cold readers publish one compatible checkpoint",async t=>{
  const dir=fixture(t);build(dir,64);
  const module=new URL("../src/native-program-journal.mjs",import.meta.url).href;
  const code="import {openNativeProgramJournal} from "+JSON.stringify(module)+";\n"+`
const store=openNativeProgramJournal(process.argv[1],{indexCheckpointMinRecords:32});
try{console.log(JSON.stringify({head:store.stats().headRevision,recovery:store.storage().programIndex.recovery}));}
finally{store.close();}`;
  const exec=promisify(execFile),results=await Promise.all(Array.from({length:3},()=>
    exec(process.execPath,["--input-type=module","-e",code,dir])));
  for(const result of results){
    const data=JSON.parse(result.stdout);assert.equal(data.head,64);
    assert.ok(["created","reused"].includes(data.recovery.status),JSON.stringify(data));
  }
  const store=openNativeProgramJournal(dir,config);
  try{
    assert.equal(store.storage().programIndex.lastReplay.records,0);
    assert.equal(store.storage().program.indexCheckpoint.files,1);
  }finally{store.close();}
});

test("packed location index keeps exact ordered SHA-256 identities through collisions, growth and verification",()=>{
  const index=createNativeProgramLocations(),expected=new Map();
  const keys=Array.from({length:18000},(_,i)=>hashObject(["location stress",i]));
  // Force the same initial probe word in a cluster. All identities still
  // differ in their remaining 224 bits, which must be compared exactly.
  for(let i=0;i<32;i++){
    const b=Buffer.from(keys[i],"hex");
    b.writeUInt32LE((b.readUInt32LE(12)^b.readUInt32LE(28))>>>0,0);
    keys[i]=b.toString("hex");
  }
  for(let start=0;start<keys.length;start+=73){
    const batch=keys.slice(start,start+73),raw=Buffer.from(batch.join(""),"hex");
    index.appendRecovered(raw);
    for(let i=0;i<batch.length;i++)expected.set(batch[i],nativeRecoveredLocation(start+i));
  }
  assert.equal(index.size,expected.size);
  for(let n=0;n<keys.length;n+=3){
    index.establish(n);expected.set(keys[n],n);
  }
  assert.deepEqual([...index],[...expected]);
  for(const [key,position] of expected){
    assert.equal(index.has(key),true);assert.equal(index.get(key),position);
  }
  assert.equal(index.get(hashObject("not in index")),undefined);
  assert.equal(index.has("bad"),false);
  assert.throws(()=>index.appendRecovered(Buffer.from(keys[99],"hex")),/duplicate object location/);
  assert.throws(()=>index.set(keys[99],1),/location identity changed/);
  assert.throws(()=>index.set(hashObject("nonconsecutive"),index.size+1),/location order/);
  const added=hashObject("append after checkpoint");
  index.set(added,index.size);expected.set(added,expected.size);
  assert.deepEqual([...index],[...expected]);
  const stats=index.stats();
  assert.ok(stats.allocatedBytes/index.size<48,JSON.stringify(stats));
  index.clear();assert.equal(index.size,0);assert.equal(index.get(keys[0]),undefined);
  index.set(keys[0],0);assert.equal(index.get(keys[0]),0);
});

test("binary restoration streams packed rows and names without changing the checkpoint bytes",()=>{
  const keys=Array.from({length:96},(_,i)=>hashObject(["packed restore",i])),old=new Map(keys.map((key,i)=>[key,i]));
  const rows=[{revision:0,root:keys[0],semanticHash:keys[0],objectStart:0,objectCount:65},
    {revision:1,root:keys[65],semanticHash:keys[65],objectStart:65,objectCount:31}];
  const names=new Map([[keys[4],"first"],[keys[66],"second"]]),receipts=new Map();
  const raw=encodeNativeProgramIndex(rows,old,receipts,names),index=createNativeProgramLocations(),restoredNames=new Map();
  restoreNativeProgramIndex(raw,1,(payload,revision,objects,recovered,names)=>{
    assert.ok(Buffer.isBuffer(objects));assert.equal(recovered,true);
    assert.equal(objects.length,rows[revision].objectCount*32);
    index.appendRecovered(objects);
    for(const [key,name] of names)restoredNames.set(key,name);
  },{packedRows:true});
  assert.deepEqual(restoredNames,names);
  assert.deepEqual(encodeNativeProgramIndex(rows,index,receipts,restoredNames),raw);
  assert.ok([...index].every(([key,position],i)=>key===keys[i]&&position===nativeRecoveredLocation(i)));
});

test("shared file prefix preserves exact identities, ordering and local verification without materializing the keys",t=>{
  const dir=fixture(t),count=50000,keys=Array.from({length:count},(_,i)=>hashObject(["shared-prefix",i]));
  const map=new Map(keys.map((key,i)=>[key,i])),rows=[{revision:0,root:keys[0],semanticHash:keys[0],objectStart:0,objectCount:count}];
  const names=new Map([[keys[4],"first"],[keys[count-1],"last"]]),receipts=new Map();
  const raw=encodeNativeProgramIndex(rows,map,receipts,names);
  const codec=createNativeSharedProgramIndexCodec(dir,{minObjects:1}),staged=codec.stage(raw,0);
  staged.publish();staged.publish();
  const shared=codec.open(staged.descriptor,0),index=createNativeProgramLocations(),restoredNames=new Map();
  index.attachShared(shared.reader);
  try{
    restoreNativeProgramIndex(shared,0,(payload,revision,objects,recovered,names)=>{
      assert.equal(objects.sharedCount,count);index.appendShared(objects.sharedCount);
      for(const [key,name] of names)restoredNames.set(key,name);
    },{packedRows:true});
    assert.deepEqual(restoredNames,names);
    const batch=Array.from({length:count},(_,i)=>keys[(i*7919)%count]);
    batch.splice(3,0,hashObject("absent-batch-key"),keys[4],keys[4],"bad");
    const before=index.stats().sharedReads,positions=index.getMany(batch);
    assert.deepEqual(positions,batch.map(key=>map.has(key)?nativeRecoveredLocation(map.get(key)):undefined));
    const after=index.stats();
    assert.ok(after.sharedReads-before<count/20,JSON.stringify(after));
    assert.ok(after.sharedBatches>0);
    const recent=keys.slice(-64);
    for(const key of recent)index.get(key);
    const warm=index.stats();
    assert.deepEqual(index.getMany(recent),recent.map(key=>nativeRecoveredLocation(map.get(key))));
    assert.ok(index.stats().sharedHits>warm.sharedHits);
    for(let n=0;n<count;n++){
      assert.equal(index.get(keys[n]),nativeRecoveredLocation(n));
      if(n%7===0)index.establish(n);
    }
    assert.equal(index.get(keys[7]),7);assert.equal(index.get(keys[8]),nativeRecoveredLocation(8));
    assert.equal(index.get(hashObject("missing")),undefined);
    assert.throws(()=>index.appendVerified(keys[55]),/duplicate object location/);
    assert.deepEqual(encodeNativeProgramIndex(rows,index,receipts,restoredNames),raw);
    const stats=index.stats();
    assert.equal(stats.sharedObjects,count);assert.equal(stats.keyBytes,0);assert.equal(stats.tailObjects,0);
    assert.equal(stats.sharedDiscriminatorBytes,count);
    assert.ok(stats.allocatedBytes<400000+count,JSON.stringify(stats));
    const absent=Array.from({length:10000},(_,i)=>hashObject(["absent-shared-prefix",i]));
    assert.ok(absent.every(key=>!map.has(key)));
    const missingBefore=index.stats();
    assert.ok(index.getMany(absent).every(value=>value===undefined));
    const missingAfter=index.stats();
    assert.ok(missingAfter.sharedPrefixMisses-missingBefore.sharedPrefixMisses>9900);
    assert.ok(missingAfter.sharedReads-missingBefore.sharedReads<100);
    // A matching 24-bit route is not an identity. Deliberately preserve
    // the first three bytes and change all remaining key material.
    const collision=keys[0].slice(0,6)+("0".repeat(58));
    assert.ok(!map.has(collision));
    assert.equal(index.get(collision),undefined);
    const tail=hashObject("new tail");index.appendVerified(tail);
    assert.equal(index.get(tail),count);assert.equal(index.stats().tailObjects,1);
    assert.equal(index.get(keys[3]),nativeRecoveredLocation(3));
    assert.deepEqual(index.getMany([tail,keys[7],keys[8],hashObject("missing"),tail]),
      [count,7,nativeRecoveredLocation(8),undefined,count]);
  }finally{index.clear();}
  const name=readdirSync(dir).find(n=>n.startsWith(".index-")),file=path.join(dir,name),broken=readFileSync(file);
  broken[broken.length-1]^=1;writeFileSync(file,broken);
  assert.throws(()=>codec.open(staged.descriptor,0),/shared index/);
});

test("shared checkpoints restore historical goals, accept concurrent tail changes and retire old generations",t=>{
  const dir=fixture(t),expected=build(dir,70),sharedConfig={...config,sharedIndexMinObjects:1,indexCheckpointMaxRatio:4};
  let a=openNativeProgramJournal(dir,sharedConfig),b,c;
  try{
    assert.equal(a.storage().programIndex.recovery.status,"created");
    assert.equal(a.storage().program.indexCheckpoint.attachments,1);
  }finally{a.close();}
  a=openNativeProgramJournal(dir,sharedConfig);
  try{
    const stats=a.storage().programIndex;
    assert.equal(stats.recovery.status,"reused");assert.equal(stats.locations.format,"shared-file-prefix");
    assert.equal(stats.lastReplay.records,6);
    assert.deepEqual(a.activeGoals(),expected.active);
    assert.deepEqual(a.head().program,expected.history[70]);
    b=openNativeProgramJournal(dir,{...sharedConfig,compactLocations:false});
    assert.deepEqual(b.stats(),a.stats());assert.deepEqual(b.checkout(3).program,expected.history[3]);
    b.close();b=undefined;
    const oldName=readdirSync(path.join(dir,"checkpoints")).find(n=>n.startsWith(".index-"));
    b=openNativeProgramJournal(dir,sharedConfig);
    const p=program(4);
    a.commit(70,p,receipt(71,p));
    assert.deepEqual(b.head().program,p);assert.ok(b.storage().programIndex.locations.tailObjects>0);
    assert.throws(()=>b.commit(70,expected.history[0],receipt(71,expected.history[0])),/Stale native store revision/);
    for(let n=72;n<=96;n++)a.commit(n-1,p,receipt(n,p));
    c=openNativeProgramJournal(dir,sharedConfig);
    assert.equal(c.storage().programIndex.recovery.status,"created");
    c.close();c=undefined;
    const names=readdirSync(path.join(dir,"checkpoints")).filter(n=>n.startsWith(".index-"));
    assert.equal(names.length,1);assert.notEqual(names[0],oldName);
    // The old reader still has a valid open descriptor to the old
    // immutable file after its directory entry has been retired.
    assert.deepEqual(b.checkout(0).program,expected.history[0]);
    assert.deepEqual(b.head().program,p);
    c=openNativeProgramJournal(dir,sharedConfig);
    assert.equal(c.storage().programIndex.locations.format,"shared-file-prefix");
    assert.equal(c.storage().programIndex.lastReplay.records,0);
    assert.equal(c.memoryRetentionRevision(),23);
    assert.deepEqual(c.taskStates([expected.forgottenTask]).get(expected.forgottenTask),{state:"forgotten",forgottenRevision:23});
    assert.equal(c.handoffStates([expected.forgottenHandoff]).get(expected.forgottenHandoff).state,"forgotten");
    for(let n=0;n<=70;n++)assert.deepEqual(c.checkout(n).program,expected.history[n]);
    c.close();c=undefined;
    const file=path.join(dir,"checkpoints",names[0]),damaged=readFileSync(file);
    damaged[damaged.length-1]^=1;writeFileSync(file,damaged);
    c=openNativeProgramJournal(dir,sharedConfig);
    assert.equal(c.storage().programIndex.recovery.status,"rejected");
    assert.equal(c.storage().programIndex.locations.format,"packed-sha256-ordinals");
    assert.deepEqual(c.head().program,p);
  }finally{a.close();b?.close();c?.close();}
});

test("eight independent readers share one exact file-backed checkpoint generation",async t=>{
  const dir=fixture(t),expected=build(dir,64),module=new URL("../src/native-program-journal.mjs",import.meta.url).href;
  const code="import {openNativeProgramJournal} from "+JSON.stringify(module)+";\n"+
    "const store=openNativeProgramJournal(process.argv[1],{indexCheckpointMinRecords:32,sharedIndexMinObjects:1,indexCheckpointMaxRatio:4});\n"+
    "try{console.log(JSON.stringify({head:store.stats().headRevision,root:store.head().program.semanticHash,old:store.checkout(0).program.semanticHash,index:store.storage().programIndex}));}finally{store.close();}";
  const exec=promisify(execFile),results=await Promise.all(Array.from({length:8},()=>
    exec(process.execPath,["--input-type=module","-e",code,dir])));
  for(const result of results){
    const data=JSON.parse(result.stdout);
    assert.equal(data.head,64);assert.equal(data.root,expected.history[64].semanticHash);
    assert.equal(data.old,expected.history[0].semanticHash);
    assert.ok(["created","reused"].includes(data.index.recovery.status),JSON.stringify(data));
    assert.equal(data.index.locations.format,"shared-file-prefix");
  }
  const files=readdirSync(path.join(dir,"checkpoints"));
  assert.equal(files.filter(n=>n.startsWith(".index-")).length,1);
  assert.equal(files.filter(n=>n.endsWith(".json")).length,1);
});

test("packed integer tuple dictionary preserves exact keys, first ownership, order and wide ordinals",()=>{
  const index=createNativeHashTupleIndex(3),rows=new Map();
  for(let i=0;i<10000;i++){
    const key=hashObject(["tuple-index",i]),tuple=[i,i%7-1,i*3];
    assert.equal(index.insert(key,tuple),true);rows.set(key,tuple);
    assert.equal(index.insert(key,[0,0,0]),false);
  }
  const key=rows.keys().next().value,wide=[Number.MAX_SAFE_INTEGER,-1,2147483648];
  index.set(key,wide);rows.set(key,wide);
  assert.deepEqual(index.get(key),wide);
  const copy=index.get(key);copy[0]=0;assert.deepEqual(index.get(key),wide);
  assert.equal(index.get(hashObject("absent tuple")),undefined);
  assert.throws(()=>index.set(hashObject("invalid tuple"),[1,2,Infinity]),/invalid hash tuple/);
  assert.deepEqual([...index],[...rows]);assert.equal(index.size,10000);
  assert.ok(index.stats().tupleBytes<10000*24);
  index.clear();assert.equal(index.size,0);assert.deepEqual([...index],[]);
});

test("shared tuple checkpoint retains exact coordinates and insertion order without loading its full table",t=>{
  const dir=fixture(t),count=20000,keys=Array.from({length:count},(_,i)=>hashObject(["shared-tuple",i])),
    whole=keys.slice(0,100).map((key,i)=>[key,1,i]),
    nodes=keys.map((key,i)=>[key,1,i%100-1,i===0?Number.MAX_SAFE_INTEGER:i]),
    snapshot={summaries:[{kind:"task",goalCount:100}],
      fragments:{stats:{},locations:whole,expressions:{stats:{},locations:nodes}}},
    codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1}),
    staged=codec.stage(Buffer.from(JSON.stringify(snapshot)),0);
  staged.publish();staged.publish();
  assert.equal(readdirSync(dir).filter(name=>name.startsWith(".index-")).length,1);
  const opened=codec.open(staged.descriptor,0),fragments=createNativeHashTupleIndex(2),expressions=createNativeHashTupleIndex(3);
  try{
    assert.deepEqual(opened.metadata.summaries,snapshot.summaries);
    assert.equal(opened.metadata.fragments.locations,undefined);
    fragments.attachShared(opened.readers.fragments);expressions.attachShared(opened.readers.expressions);
    assert.deepEqual(fragments.get(keys[99]),[1,99]);
    for(let i=0;i<count;i+=31)assert.deepEqual(expressions.get(keys[i]),nodes[i].slice(1));
    assert.deepEqual(expressions.get(keys[0]),[1,-1,Number.MAX_SAFE_INTEGER]);
    const absent=keys[0].slice(0,6)+"0".repeat(58);
    assert.ok(!keys.includes(absent));assert.equal(expressions.get(absent),undefined);
    assert.equal(expressions.insert(keys[0],[2,0,0]),false);
    assert.throws(()=>expressions.set(keys[0],[2,0,0]),/immutable shared tuple/);
    const tail=hashObject("new tuple tail");assert.equal(expressions.insert(tail,[2,0,0]),true);
    assert.equal(expressions.stats().sharedObjects,count);
    assert.equal(expressions.stats().tailObjects,1);
    assert.ok(expressions.stats().allocatedBytes<count*56);
    const queries=Array.from({length:75001},(_,i)=>i%11===0?absent:i%11===1?tail:keys[(i*37)%count]);
    const expectedByKey=new Map(nodes.map(([key,...tuple])=>[key,tuple]));expectedByKey.set(tail,[2,0,0]);
    assert.deepEqual(expressions.getMany(queries),queries.map(key=>expectedByKey.get(key)));
    const beforeBatch=expressions.stats().sharedReads;
    const expected=nodes.map(row=>row.slice(1));
    assert.deepEqual(expressions.getMany(keys),expected);
    assert.ok(expressions.stats().sharedReads-beforeBatch<count/10);
    assert.deepEqual([...fragments],whole.map(([key,...tuple])=>[key,tuple]));
    assert.deepEqual([...expressions],[...nodes.map(([key,...tuple])=>[key,tuple]),[tail,[2,0,0]]]);
    const hotBefore=expressions.stats().sharedReads;
    for(let i=0;i<20;i++)assert.deepEqual(expressions.get(keys[0]),nodes[0].slice(1));
    assert.ok(expressions.stats().sharedReads-hotBefore<=1);
  }finally{fragments.clear();expressions.clear();opened.reader.close();}
  const native=codec.open(staged.descriptor,0,{nativeBatch:true});
  try{
    const request=[...keys,keys[0],null,hashObject("missing native tuple")];
    assert.deepEqual(native.readers.expressions.findTuples(request),
      [...nodes.map(row=>row.slice(1)),nodes[0].slice(1),undefined,undefined]);
    assert.ok(native.readers.expressions.stats().nativeQueries>10000);
  }finally{native.reader.close();}
  const file=path.join(dir,readdirSync(dir).find(name=>name.startsWith(".index-"))),damaged=readFileSync(file);
  damaged[damaged.length-1]^=1;writeFileSync(file,damaged);
  assert.throws(()=>codec.open(staged.descriptor,0),/shared index fingerprint|shared integer tuple|shared expression location/);
});

test("streamed tuple generations match the original checkpoint bytes, sort only the tail and discard abandoned stages",t=>{
  const dir=fixture(t),codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1}),fragments=createNativeHashTupleIndex(2),
    nodes=createNativeHashTupleIndex(3),summaries=[{kind:"task",goalCount:256},{kind:"handoff",operationCount:256}],
    wholeStats={records:2},nodeStats={uniqueNodes:0};
  const input=()=>({summaries,fragments:{stats:wholeStats,locations:fragments.sortedSource()},
    expressions:{stats:nodeStats,locations:nodes.sortedSource()}});
  const legacy=()=>Buffer.from(JSON.stringify({summaries,fragments:{stats:wholeStats,
    locations:Array.from(fragments,([key,tuple])=>[key,...tuple]),
    expressions:{stats:nodeStats,locations:Array.from(nodes,([key,tuple])=>[key,...tuple])}}}));
  function add(start,end){
    for(let i=start;i<end;i++){
      const key=hashObject(["streamed-tuple",i]),sequence=1+Math.floor(i/256),slot=i%256;
      fragments.insert(key,[sequence,slot]);
      nodes.insert(key,[sequence,slot-1,i===end-1?Number.MAX_SAFE_INTEGER:i]);
    }
    nodeStats.uniqueNodes=nodes.size;
  }
  function identical(revision,merged,sorted){
    const raw=legacy(),old=codec.stage(raw,revision),stream=codec.stageDirect(input(),revision);
    assert.equal(stream.rawBytes,raw.length);
    assert.deepEqual(stream.descriptor,old.descriptor);
    assert.equal(stream.metrics.mergedObjects,merged);assert.equal(stream.metrics.sortedObjects,sorted);
    assert.ok(stream.metrics.outputBufferBytes<=65536);
    old.publish();
    const opened=stream.publish({adopt:true});
    assert.equal(readdirSync(dir).filter(n=>n.startsWith(".stage-index-")).length,0);
    assert.deepEqual(opened.metadata.summaries,summaries);
    stream.discard();return opened;
  }
  try{
    add(0,256);
    const first=identical(1,0,512);
    fragments.clear();nodes.clear();fragments.attachShared(first.readers.fragments);nodes.attachShared(first.readers.expressions);
    add(256,512);
    const second=identical(2,512,512);
    assert.deepEqual([...second.readers.fragments.orderedTuples()],[...fragments]);
    assert.deepEqual([...second.readers.expressions.orderedTuples()],[...nodes]);
    second.reader.close();
    const abandoned=codec.stageDirect(input(),3);abandoned.discard();abandoned.discard();
    assert.equal(readdirSync(dir).filter(n=>n.startsWith(".stage-index-")).length,0);
    assert.equal(readdirSync(dir).filter(n=>n.startsWith(".index-")).length,2);
    const failing=input();
    failing.expressions.locations={...failing.expressions.locations,*rows(){throw new Error("interrupted merge");}};
    assert.throws(()=>codec.stageDirect(failing,3),/interrupted merge/);
    assert.equal(readdirSync(dir).filter(n=>n.startsWith(".stage-index-")).length,0);
  }finally{fragments.clear();nodes.clear();}
});

test("paged primary directory must exactly match authenticated summaries and cannot publish a mismatched index",t=>{
  const dir=fixture(t),codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1}),keys=createNativeProgramLocations(),
    fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3);
  const summaries=Array.from({length:257},(_,i)=>({kind:"task",id:hashObject(["paged-primary",i]),
    revision:i,baseline:hashObject("baseline"),goalsHash:hashObject(["goals",i]),functions:["f"],goalCount:1}));
  for(const summary of summaries)keys.appendVerified(summary.id);
  const snapshot={summaries,pagedSummaries:true,primary:keys.sortedSource(),fragments:{stats:{},locations:fragments.sortedSource()},
    expressions:{stats:{},locations:nodes.sortedSource()}};
  const staged=codec.stageDirect(snapshot,1);
  try{
    const opened=staged.publish({adopt:true});
    try{
      assert.equal(opened.metadata.summaries.length,257);
      assert.equal(opened.readers.identities.count,257);
      for(const i of [256,0,128,32,64,190]){
        assert.equal(opened.readers.identities.find(summaries[i].id),i);
        assert.deepEqual(opened.readers.summaries.at(i),summaries[i]);
      }
      assert.throws(()=>{opened.readers.summaries.at(0).functions.push("corruption");},TypeError);
      assert.deepEqual([...opened.readers.summaries],summaries);
      assert.ok(opened.readers.summaries.stats().cachedPages<=8);
    }finally{opened.reader.close();}
  }finally{staged.discard();}
  const wrong=createNativeProgramLocations();
  for(let i=0;i<summaries.length;i++)wrong.appendVerified(i===0?summaries[1].id:i===1?summaries[0].id:summaries[i].id);
  const invalid=codec.stageDirect({...snapshot,primary:wrong.sortedSource()},2);
  try{assert.throws(()=>invalid.publish(),/primary key differs from summary identity/);}
  finally{invalid.discard();wrong.clear();}
  assert.equal(readdirSync(dir).filter(name=>name.startsWith(".index-")).length,1);
  assert.equal(readdirSync(dir).filter(name=>name.startsWith(".stage-index-")).length,0);
  const file=path.join(dir,readdirSync(dir).find(name=>name.startsWith(".index-"))),data=readFileSync(file);
  const live=codec.open(staged.descriptor,1),damaged=Buffer.from(data);
  try{
    damaged[damaged.length-1]^=1;writeFileSync(file,damaged);
    assert.throws(()=>live.readers.summaries.at(256),/verified page changed/);
  }finally{live.reader.close();writeFileSync(file,data);}
  const offset=staged.descriptor.sections.reduce((n,s)=>n+s.bytes,0)+24+4;
  data[offset]^=1;writeFileSync(file,data);
  assert.throws(()=>codec.open(staged.descriptor,1),/primary key differs|shared index fingerprint|invalid shared index/);
  keys.clear();fragments.clear();nodes.clear();
});

test("verified primary pages reuse exact page identities and coalesce interleaved mixed demand",t=>{
  const dir=fixture(t),codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1}),keys=createNativeProgramLocations(),
    fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3);
  const summaries=Array.from({length:513},(_,i)=>({kind:i%2?"handoff":"task",
    id:hashObject(["batched-primary",i]),revision:i,baseline:hashObject("baseline"),
    ...(i%2?{candidate:hashObject(["candidate",i]),operationCount:2}:{goalsHash:hashObject(["goals",i]),goalCount:1}),functions:["f"]}));
  for(const row of summaries)keys.appendVerified(row.id);
  const snapshot={summaries,pagedSummaries:true,primary:keys.sortedSource(),
    fragments:{stats:{},locations:fragments.sortedSource()},expressions:{stats:{},locations:nodes.sortedSource()}};
  const stages=[64,16,8].map(summaryPageSize=>codec.stageDirect({...snapshot,summaryPageSize},1));
  let first;
  try{
    for(const stage of stages){
      stage.publish();const opened=codec.open(stage.descriptor,1),reader=opened.readers.summaries;
      try{
        assert.equal(stage.descriptor.summaries.recordHash,stages[0].descriptor.summaries.recordHash);
        assert.equal(reader.shape.records,summaries.length);
        assert.equal(reader.shape.occurrences,769);
        assert.equal(reader.shape.handoffBytes,65);
        for(let i=0;i<summaries.length;i++)assert.equal(reader.shape.isHandoff(i+1),i%2===1);
        assert.equal(reader.shape.isHandoff(0),false);
        assert.equal(reader.shape.isHandoff(514),false);
        const query=[];
        for(let pass=0;pass<4;pass++)for(let i=0;i<summaries.length;i+=reader.pageSize)
          query.push(Math.min(i+pass,summaries.length-1));
        query.push(-1,undefined,513);
        const before=reader.stats(),found=reader.getMany(query),after=reader.stats();
        assert.deepEqual(found,query.map(i=>i>=0?summaries[i]:undefined));
        assert.equal(after.reads-before.reads,Math.ceil(summaries.length/reader.pageSize));
        assert.equal(after.batches-before.batches,1);
        assert.ok(after.cachedPages<=8);
        assert.equal(after.verificationBytes,Math.ceil(summaries.length/reader.pageSize)*56);
        if(!first)first=reader.pageDigest(0);
        else assert.notEqual(first,reader.pageDigest(0));
      }finally{opened.reader.close();}
    }
  }finally{for(const stage of stages)stage.discard();keys.clear();fragments.clear();nodes.clear();}
});

test("authenticated program key generation verifies only demanded pages while preserving exact order and negative membership",t=>{
  const dir=fixture(t),count=50000,locations=createNativeProgramLocations(),
    keys=Array.from({length:count},(_,i)=>hashObject(["authenticated keys",i]));
  for(const key of keys)locations.appendVerified(key);
  const rows=[{revision:0,root:keys[0],semanticHash:keys[0],objectStart:0,objectCount:count}],
    raw=encodeNativeProgramIndex(rows,locations,new Map(),new Map()),
    codec=createNativeSharedProgramIndexCodec(dir,{minObjects:1,authenticatedPages:true}),
    stage=codec.stage(raw,0);
  stage.publish();
  const descriptor=stage.descriptor,file=path.join(dir,readdirSync(dir).find(name=>name.startsWith(".index-")));
  assert.equal(descriptor.schema,"gs-code/native-program-index-pages-v1");
  assert.ok(descriptor.bytes-descriptor.content.bytes<count*1);
  let opened=codec.open(descriptor,0);
  try{
    const reader=opened.reader;
    assert.equal(reader.stats().verifiedPages,0);
    assert.ok(reader.stats().openingBytes<descriptor.bytes/20);
    assert.equal(reader.find(keys[0]),0);
    assert.equal(reader.stats().verifiedPages,1);
    const query=[keys[999],keys[0],keys[count-1],...keys.slice(120,200),keys[999],null,"bad"];
    const expected=query.map(key=>keys.indexOf(key)).map(n=>n<0?undefined:n);
    assert.deepEqual(reader.findMany(query),expected);
    assert.equal(reader.find("0".repeat(64)),undefined);
    assert.equal(reader.find("f".repeat(64)),undefined);
    assert.ok(reader.stats().verifiedPages<reader.stats().pages);
    const copy=Buffer.allocUnsafe(count*32);reader.copyHashes(copy);
    for(let i=0;i<count;i++)assert.equal(copy.toString("hex",i*32,i*32+32),keys[i]);
  }finally{opened.reader.close();}
  const original=readFileSync(file),start=24+Number(original.readBigUInt64LE(8)),page=10,
    first=original.toString("hex",start+page*128*36,start+page*128*36+32),damaged=Buffer.from(original);
  // Corruption inside a page not yet requested is not read at open.
  damaged[start+page*128*36+33]^=1;writeFileSync(file,damaged);
  opened=codec.open(descriptor,0);
  try{
    assert.equal(opened.reader.stats().verifiedPages,0);
    assert.throws(()=>opened.reader.find(first),/page fingerprint mismatch/);
    assert.equal(opened.reader.find(original.toString("hex",start,start+32)),original.readUInt32LE(start+32));
  }finally{opened.reader.close();}
  assert.throws(()=>codec.open(descriptor,0,{verifyAll:true}),/page fingerprint mismatch/);
  const wrongDirectory=Buffer.from(original);wrongDirectory[wrongDirectory.length-1]^=1;writeFileSync(file,wrongDirectory);
  assert.throws(()=>codec.open(descriptor,0),/directory fingerprint mismatch/);
  const wrongHeader=Buffer.from(original);wrongHeader[24]^=1;writeFileSync(file,wrongHeader);
  assert.throws(()=>codec.open(descriptor,0),/header fingerprint mismatch/);
  writeFileSync(file,original);
  // Legacy readers remain available; a new reader can use either format.
  const legacy=createNativeSharedProgramIndexCodec(dir,{minObjects:1}).stage(raw,1);legacy.publish();
  opened=codec.open(legacy.descriptor,1);
  try{assert.equal(opened.reader.find(keys[count-1]),count-1);}finally{opened.reader.close();}
  locations.clear();
});

test("authenticated key reader adapts dense demand and keeps retired generations independently readable",t=>{
  const dir=fixture(t),count=20000,locations=createNativeProgramLocations(),
    keys=Array.from({length:count},(_,i)=>hashObject(["adaptive authenticated",i]));
  for(const key of keys)locations.appendVerified(key);
  const raw=encodeNativeProgramIndex([{revision:0,root:keys[0],semanticHash:keys[0],objectStart:0,objectCount:count}],
    locations,new Map(),new Map()),codec=createNativeSharedProgramIndexCodec(dir,{minObjects:1,authenticatedPages:true}),
    staged=codec.stage(raw,0);
  staged.publish();
  const opened=codec.open(staged.descriptor,0),retired=codec.open(staged.descriptor,0);
  try{
    const reader=opened.reader;
    assert.equal(reader.find(keys[0]),0);
    for(let i=0;i<100;i++)assert.equal(reader.find(keys[0]),0);
    assert.equal(reader.stats().verifiedPages,1);
    assert.equal(reader.stats().hotHits,100);
    assert.equal(reader.stats().mode,"demand");
    const query=keys.slice(100,1500);
    assert.deepEqual(reader.findMany(query),query.map((_,i)=>100+i));
    assert.equal(reader.stats().mode,"full");
    assert.equal(reader.stats().promotedBytes,staged.descriptor.content.bytes);
    assert.equal(reader.find(keys[count-1]),count-1);
    const file=path.join(dir,readdirSync(dir).find(n=>n.startsWith(".index-")));
    rmSync(file);
    assert.deepEqual(retired.reader.findMany(query),query.map((_,i)=>100+i));
    assert.equal(retired.reader.stats().mode,"demand");
    assert.equal(retired.reader.find(keys[count-1]),count-1);
    assert.equal(reader.find(keys[count-2]),count-2);
  }finally{opened.reader.close();retired.reader.close();locations.clear();}
});

test("authenticated memory catalog independently verifies all sorted domains and summary pages on demand",t=>{
  const dir=fixture(t),codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1,authenticatedPages:true}),
    keys=createNativeProgramLocations(),fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3);
  const count=4097,summaries=Array.from({length:count},(_,i)=>({kind:i%2?"handoff":"task",
    id:hashObject(["authenticated-summary",i]),revision:i,baseline:hashObject("baseline"),
    ...(i%2?{candidate:hashObject(["candidate",i]),operationCount:1}:{goalsHash:hashObject(["goal",i]),goalCount:1}),
    functions:["f"]}));
  const fragmentKeys=[],nodeKeys=[];
  for(let i=0;i<count;i++){
    keys.appendVerified(summaries[i].id);
    fragmentKeys.push(hashObject(["authenticated-fragment",i]));
    nodeKeys.push(hashObject(["authenticated-node",i]));
    fragments.insert(fragmentKeys[i],[i+1,0]);
    nodes.insert(nodeKeys[i],[i+1,-1,i===count-1?Number.MAX_SAFE_INTEGER:i]);
  }
  const snapshot={summaries,pagedSummaries:true,summaryPageSize:16,primary:keys.sortedSource(),
    fragments:{stats:{},locations:fragments.sortedSource()},expressions:{stats:{},locations:nodes.sortedSource()}};
  const stage=codec.stageDirect(snapshot,1);stage.publish();
  const descriptor=stage.descriptor,file=path.join(dir,readdirSync(dir).find(name=>name.startsWith(".index-")));
  assert.equal(descriptor.schema,"gs-code/native-memory-index-file-v3");
  assert.equal(descriptor.sections[0].content.width,2);
  assert.equal(descriptor.sections[1].content.cellBytes,8);
  let opened=codec.open(descriptor,1);
  try{
    const {fragments:f,expressions:n,identities:k,summaries:r}=opened.readers;
    for(const reader of [f,n,k]){
      assert.equal(reader.stats().verifiedPages,0);assert.equal(reader.stats().mode,"demand");
    }
    assert.equal(r.stats().openingDecodedRows,0);assert.equal(r.stats().reads,0);
    assert.equal(r.shape.occurrences,count);assert.equal(r.shape.isHandoff(2),true);assert.equal(r.shape.isHandoff(3),false);
    assert.equal(k.find(summaries[200].id),200);
    assert.deepEqual(f.findTuple(fragmentKeys[400]),[401,0]);
    assert.deepEqual(n.findTuple(nodeKeys[count-1]),[count,-1,Number.MAX_SAFE_INTEGER]);
    const copy=n.findTuple(nodeKeys[count-1]);copy[2]=0;
    assert.equal(n.findTuple(nodeKeys[count-1])[2],Number.MAX_SAFE_INTEGER);
    assert.deepEqual(r.at(200),summaries[200]);
    assert.deepEqual(n.findTuples([nodeKeys[3],null,nodeKeys[3],hashObject("missing")]),
      [[4,-1,3],undefined,[4,-1,3],undefined]);
    assert.ok(r.stats().reads<=2);
    const query=Array.from({length:2500},(_,i)=>(i*79)%count);
    assert.deepEqual(n.findTuples(query.map(i=>nodeKeys[i])),query.map(i=>[i+1,-1,i===count-1?Number.MAX_SAFE_INTEGER:i]));
    assert.equal(n.stats().mode,"full");
    assert.deepEqual([...n.orderedTuples()],nodeKeys.map((key,i)=>[key,[i+1,-1,i===count-1?Number.MAX_SAFE_INTEGER:i]]));
  }finally{opened.reader.close();}
  const original=readFileSync(file),fragmentStart=24+Number(original.readBigUInt64LE(8)),page=9,entry=44,
    target=original.toString("hex",fragmentStart+page*128*entry,fragmentStart+page*128*entry+32),
    corrupted=Buffer.from(original);
  corrupted[fragmentStart+page*128*entry+40]^=1;writeFileSync(file,corrupted);
  opened=codec.open(descriptor,1);
  try{
    assert.equal(opened.readers.fragments.stats().verifiedPages,0);
    assert.throws(()=>opened.readers.fragments.findTuple(target),/page fingerprint mismatch/);
    assert.deepEqual(opened.readers.summaries.at(3),summaries[3]);
  }finally{opened.reader.close();}
  assert.throws(()=>codec.open(descriptor,1,{verifyAll:true}),/page fingerprint mismatch/);
  const summaryBase=descriptor.sections.reduce((n,s)=>n+s.bytes,0)+descriptor.primary.bytes,
    summaryCorruption=Buffer.from(original);
  summaryCorruption[summaryBase+descriptor.summaries.proof.contentBytes-1]^=1;
  writeFileSync(file,summaryCorruption);
  opened=codec.open(descriptor,1);
  try{
    assert.equal(opened.readers.summaries.stats().openingDecodedRows,0);
    assert.throws(()=>opened.readers.summaries.at(count-1),/verified page changed/);
    assert.deepEqual(opened.readers.summaries.at(0),summaries[0]);
  }finally{opened.reader.close();}
  assert.throws(()=>codec.open(descriptor,1,{verifyAll:true}),/decompression|fingerprint|checksum/);
  const wrongProof=Buffer.from(original);wrongProof[wrongProof.length-1]^=1;writeFileSync(file,wrongProof);
  assert.throws(()=>codec.open(descriptor,1),/summary proof fingerprint mismatch/);
  writeFileSync(file,original);
  // Publisher proves the bijection before trusting any lazy reader.
  const wrong=createNativeProgramLocations();
  for(let i=0;i<count;i++)wrong.appendVerified(summaries[i===0?1:i===1?0:i].id);
  const invalid=codec.stageDirect({...snapshot,primary:wrong.sortedSource()},2);
  try{assert.throws(()=>invalid.publish(),/primary key differs from summary identity/);}
  finally{invalid.discard();wrong.clear();}
  keys.clear();fragments.clear();nodes.clear();
});

test("authenticated catalogs support empty tuple domains and older resident metadata",t=>{
  const dir=fixture(t),codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1,authenticatedPages:true}),
    fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3),
    key=hashObject("only expression"),summaries=[{kind:"task",goalCount:1}];
  nodes.insert(key,[1,0,0]);
  const stage=codec.stageDirect({summaries,fragments:{stats:{},locations:fragments.sortedSource()},
    expressions:{stats:{},locations:nodes.sortedSource()}},0);
  stage.publish();const opened=codec.open(stage.descriptor,0);
  try{
    assert.deepEqual(opened.metadata.summaries,summaries);
    assert.equal(opened.readers.fragments.count,0);assert.equal(opened.readers.fragments.findTuple(key),undefined);
    assert.deepEqual([...opened.readers.fragments.orderedTuples()],[]);
    assert.deepEqual(opened.readers.expressions.findTuple(key),[1,0,0]);
  }finally{opened.reader.close();fragments.clear();nodes.clear();}
});

test("large-source checkpoint recovery authenticates only actual journal demand and preserves historical programs",t=>{
  const dir=fixture(t),expected=build(dir,64),config={indexCheckpointMinRecords:32,sharedIndexMinObjects:1,
    indexCheckpointMaxRatio:8,authenticatedSourceMinBytes:1};
  let store=openNativeProgramJournal(dir,config);
  try{
    assert.equal(store.storage().programIndex.recovery.sourceMode,"committed");
  }finally{store.close();}
  store=openNativeProgramJournal(dir,config);
  try{
    const storage=store.storage().programIndex;
    assert.equal(storage.recovery.status,"reused");
    assert.equal(storage.recovery.sourceMode,"demand");
    assert.equal(storage.recovery.verification.hashedBytes,0);
    assert.equal(storage.lastReplay.records,0);
    for(const n of [0,1,2,32,33,63,64])assert.deepEqual(store.checkout(n).program,expected.history[n]);
    assert.ok(store.storage().programIndex.recovery.verification.demand.verifiedBlocks>0);
  }finally{store.close();}
});

test("a new program checkpoint extends the previous source commitment without rehashing its prefix",t=>{
  const dir=fixture(t),config={indexCheckpointMinRecords:32,sharedIndexMinObjects:1,
    indexCheckpointMaxRatio:8,authenticatedSourceMinBytes:1};
  const initial=build(dir,64);
  let store=openNativeProgramJournal(dir,config);
  try{
    const old=store.storage().programIndex.recovery;
    assert.equal(old.sourceMode,"committed");
    for(let n=65;n<=96;n++){
      const p=program(n%4+1);store.commit(n-1,p,receipt(n,p));
    }
  }finally{store.close();}
  store=openNativeProgramJournal(dir,config);
  try{
    const recovery=store.storage().programIndex.recovery;
    assert.equal(recovery.status,"created",JSON.stringify(recovery));
    assert.equal(recovery.revision,96);
    assert.ok(recovery.extension.committedBytes>0);
    assert.ok(recovery.extension.hashedBytes>0);
    assert.equal(recovery.extension.committedBytes+recovery.extension.hashedBytes,recovery.sourceBytes);
    assert.equal(recovery.verification.hashedBytes,recovery.extension.hashedBytes);
    assert.deepEqual(store.checkout(32).program,initial.history[32]);
    assert.deepEqual(store.checkout(96).program,program(1));
    t.diagnostic(JSON.stringify({extension:recovery.extension,verification:recovery.verification}));
  }finally{store.close();}
  store=openNativeProgramJournal(dir,config);
  try{
    const recovery=store.storage().programIndex.recovery;
    assert.equal(recovery.status,"reused");
    assert.equal(recovery.sourceMode,"demand");
    assert.equal(recovery.verification.hashedBytes,0);
    assert.deepEqual(store.checkout(64).program,initial.history[64]);
    assert.deepEqual(store.checkout(96).program,program(1));
  }finally{store.close();}
});

test("shared secondary groups retain exact ranges pairs and sparse ordinals with authenticated demand",t=>{
  const dir=fixture(t),count=20001,codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1,authenticatedPages:true}),
    keys=createNativeProgramLocations(),fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3);
  const baseline=hashObject("selection baseline"),goal=hashObject("selection goal");
  const summaries=Array.from({length:count},(_,i)=>({kind:"task",id:hashObject(["selection",i]),
    revision:Math.floor(i/3),baseline,goalsHash:goal,goalCount:3,
    functions:["all",i%2?"odd":"even",...(i===0||i===count-1?["pair"]:[])]}));
  for(const row of summaries)keys.appendVerified(row.id);
  const snapshot={summaries,pagedSummaries:true,summaryPageSize:16,sharedSelections:true,
    primary:keys.sortedSource(),fragments:{stats:{},locations:fragments.sortedSource()},
    expressions:{stats:{},locations:nodes.sortedSource()}};
  const stage=codec.stageDirect(snapshot,1);stage.publish();
  const descriptor=stage.descriptor,file=path.join(dir,readdirSync(dir).find(name=>name.startsWith(".index-")));
  assert.equal(descriptor.schema,"gs-code/native-memory-index-file-v4");
  assert.ok(descriptor.postings.values.count>16384);
  let opened=codec.open(descriptor,1);
  try{
    const shared=opened.readers.selections,functions=shared.domain("byFunction");
    assert.equal(shared.stats().directory.verifiedPages,0);
    assert.equal(shared.stats().valueReads,0);
    const range=functions.get("all");
    assert.equal(range.size,count);assert.equal(range.has(count),true);assert.equal(range.has(count+1),false);
    assert.deepEqual([...functions.get("pair")],[1,count]);
    assert.equal(shared.stats().valueReads,0);
    const sparse=functions.get("even"),expected=Array.from({length:10001},(_,i)=>i*2+1);
    assert.equal(sparse.size,expected.length);
    assert.deepEqual([...sparse],expected);
    for(const n of [0,1,2,3,4096,16383,16384,count,count+1])assert.equal(sparse.has(n),expected.includes(n));
    assert.deepEqual([...shared.domain("byRevision").get(123)],[370,371,372]);
    assert.equal(shared.domain("byGoal").get(goal).size,count);
    assert.equal(shared.domain("byTask").get(summaries[0].id).size,0);
    assert.equal(functions.get("missing").size,0);
  }finally{opened.reader.close();}
  const original=readFileSync(file),start=descriptor.bytes-descriptor.postings.bytes+descriptor.postings.directory.bytes,
    bad=Buffer.from(original);
  bad[start]^=1;writeFileSync(file,bad);
  opened=codec.open(descriptor,1);
  try{
    assert.equal(opened.readers.selections.domain("byFunction").get("all").size,count);
    assert.throws(()=>[...opened.readers.selections.domain("byFunction").get("even")],/selection value block fingerprint mismatch/);
  }finally{opened.reader.close();}
  assert.throws(()=>codec.open(descriptor,1,{verifyAll:true}),/selection value block fingerprint mismatch/);
  const badDirectory=Buffer.from(original);badDirectory[badDirectory.length-1]^=1;writeFileSync(file,badDirectory);
  assert.throws(()=>codec.open(descriptor,1),/selection value directory fingerprint mismatch/);
  writeFileSync(file,original);
  const smaller=codec.stageDirect(snapshot,2,{acceptAttachment:()=>false});
  try{
    assert.equal(smaller.descriptor.schema,"gs-code/native-memory-index-file-v3");
    assert.equal(smaller.descriptor.postings,undefined);
    assert.equal(smaller.metrics.selectionOmittedBytes,descriptor.postings.bytes);
    smaller.publish();
    opened=codec.open(smaller.descriptor,2);
    try{assert.deepEqual(opened.readers.summaries.at(count-1),summaries[count-1]);}
    finally{opened.reader.close();}
  }finally{smaller.discard();keys.clear();fragments.clear();nodes.clear();}
});

test("summary history certification independently rejects invalid semantic relations during publication",t=>{
  const dir=fixture(t),baseline=hashObject("history baseline"),projectIdentity=hashObject("history project"),
    goalsHash=hashObject("history goals"),taskId=nativeTaskId(1,baseline,goalsHash),handoffId=hashObject("history handoff");
  let epoch=0,baselineChecks=0;
  const history={projectIdentity,revisionHash:()=>{baselineChecks++;return baseline;},
    recordHash:revision=>hashObject(["program record",epoch,revision])},
    codec=createNativeSharedMemoryIndexCodec(dir,{minObjects:1,authenticatedPages:true,history}),
    fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3),keys=createNativeProgramLocations();
  const rows=[{kind:"task",id:taskId,revision:1,baseline,goalsHash,functions:["f"],goalCount:1},
    {kind:"handoff",id:handoffId,revision:2,baseline,goalsHash,taskId,candidate:hashObject("candidate"),
      functions:[],operationCount:0}];
  for(const row of rows)keys.appendVerified(row.id);
  const snapshot={summaries:rows,pagedSummaries:true,sharedSelections:true,primary:keys.sortedSource(),
    fragments:{stats:{},locations:fragments.sortedSource()},expressions:{stats:{},locations:nodes.sortedSource()}};
  try{
    const stage=codec.stageDirect(snapshot,1);
    try{stage.publish();}finally{stage.discard();}
    assert.equal(baselineChecks,2);
    baselineChecks=0;
    const opened=codec.open(stage.descriptor,1);
    try{
      assert.equal(opened.readers.summaries.historyValidation.through,2);
      assert.equal(opened.readers.summaries.stats().openingDecodedRows,0);
      assert.equal(baselineChecks,0);
      const groups=opened.readers.selections.domain("byRevision");
      const query=[2,1,0,2,1,3,4,5,6,7,8,9,2];
      assert.deepEqual(groups.getMany(query).map(group=>[...group]),query.map(n=>n===1?[1]:n===2?[2]:[]));
      assert.equal(opened.readers.selections.stats().groupBatches,1);
      const hits=opened.readers.selections.stats().groupHits;
      assert.deepEqual(groups.getMany(query).map(group=>[...group]),query.map(n=>n===1?[1]:n===2?[2]:[]));
      assert.ok(opened.readers.selections.stats().groupHits>=hits+query.length);
      assert.ok(Object.isFrozen(groups.get(1)));
    }finally{opened.reader.close();}
    const withoutHistory=createNativeSharedMemoryIndexCodec(dir,{minObjects:1,authenticatedPages:true})
      .open(stage.descriptor,1);
    try{assert.equal(withoutHistory.readers.summaries.historyValidation,undefined);}
    finally{withoutHistory.reader.close();}
    epoch++;
    assert.throws(()=>codec.open(stage.descriptor,1),/summary program history commitment mismatch/);
    epoch--;
    for(const [bad,pattern] of [
      [{...rows[1],goalsHash:hashObject("wrong goals")},/invalid indexed handoff goal identity/],
      [{...rows[1],taskId:hashObject("missing task")},/missing or incompatible referenced task/],
      [{...rows[1],baseline:hashObject("wrong baseline")},/record baseline differs from program history/]
    ]){
      const invalid=codec.stageDirect({...snapshot,summaries:[rows[0],bad]},2);
      try{assert.throws(()=>invalid.publish(),pattern);}
      finally{invalid.discard();}
    }
  }finally{keys.clear();fragments.clear();nodes.clear();}
});

test("native packed search participates in shared program batch lookup with exact results",t=>{
  const dir=fixture(t),count=20000,locations=createNativeProgramLocations(),
    keys=Array.from({length:count},(_,i)=>hashObject(["native index batch",i]));
  for(const key of keys)locations.appendVerified(key);
  const raw=encodeNativeProgramIndex([{revision:0,root:keys[0],semanticHash:keys[0],objectStart:0,objectCount:count}],
    locations,new Map(),new Map()),codec=createNativeSharedProgramIndexCodec(dir,{minObjects:1}),
    stage=codec.stage(raw,0);
  stage.publish();
  const normal=codec.open(stage.descriptor,0),native=codec.open(stage.descriptor,0,{nativeBatch:true});
  try{
    const request=[...keys.slice(500,15000),null,"bad",hashObject("absent"),keys[500],keys[0],keys[count-1]];
    assert.deepEqual(native.reader.findMany(request),normal.reader.findMany(request));
    const stats=native.reader.stats();
    assert.ok(stats.nativeBatches>0);assert.ok(stats.nativeQueries>10000);assert.equal(stats.nativeWindowBytes,131072);
    assert.equal(native.reader.find(keys[0]),0);
    assert.deepEqual(native.reader.findMany([keys[2],keys[2],null,keys[4]]),[2,2,undefined,4]);
    const wide=Array.from({length:100003},(_,i)=>i%17===0?null:keys[(i*37)%count]),
      expected=wide.map((key,i)=>key===null?undefined:(i*37)%count);
    for(const reader of [normal.reader,native.reader]){
      const batches=reader.stats().batches;
      assert.equal(reader.find(keys[0]),0);
      const hits=reader.stats().hits;
      assert.deepEqual(reader.findMany(wide),expected);
      assert.equal(reader.stats().batches,batches+1);
      assert.equal(reader.find(keys[0]),0);
      assert.ok(reader.stats().hits>hits);
      const boundary=new Array(262149).fill(null);
      boundary[65535]=keys[19];boundary[65536]=keys[20];
      boundary[262143]=keys[21];boundary[262144]=keys[22];boundary[262148]=keys[23];
      const positions=reader.findMany(boundary);
      assert.equal(positions.length,boundary.length);
      assert.deepEqual([65535,65536,262143,262144,262148].map(i=>positions[i]),[19,20,21,22,23]);
      assert.equal(positions[262145],undefined);
    }
  }finally{normal.reader.close();native.reader.close();locations.clear();}
});

test("a fully checked shared catalog lends its immutable inode to the native mapped lookup",{skip:process.platform!=="linux"||process.arch!=="x64"},async t=>{
  const dir=fixture(t),count=18000,locations=createNativeProgramLocations(),
    keys=Array.from({length:count},(_,i)=>hashObject(["mapped shared lookup",i]));
  for(const key of keys)locations.appendVerified(key);
  const raw=encodeNativeProgramIndex([{revision:0,root:keys[0],semanticHash:keys[0],objectStart:0,objectCount:count}],
    locations,new Map(),new Map()),codec=createNativeSharedProgramIndexCodec(dir,{minObjects:1}),stage=codec.stage(raw,0);
  stage.publish();
  const reader=codec.open(stage.descriptor,0).reader;
  let mapped;
  try{
    mapped=await reader.openMappedLookup({capacity:1024,timeout:10000});
    const requests=Array.from({length:12003},(_,i)=>i%13===0?null:i%11===0?hashObject(["absent mapped",i]):keys[(i*37)%count]),
      expected=reader.findMany(requests),before=reader.stats().reads;
    assert.deepEqual(await mapped.findMany(requests),expected);
    assert.equal(reader.stats().reads,before);
    assert.ok(mapped.stats().queries>10000);
    reader.close();
    const file=path.join(dir,readdirSync(dir).find(name=>name.startsWith(".index-")));
    unlinkSync(file);
    assert.deepEqual(await mapped.findMany([keys[0],keys[count-1],keys[0],null]),[0,count-1,0,undefined]);
    await mapped.close();mapped=undefined;
  }finally{reader.close();if(mapped)await mapped.abort();locations.clear();}
});

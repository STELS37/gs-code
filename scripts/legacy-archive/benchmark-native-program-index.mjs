// Measure the same native graph history with full replay and its derived index.
// Compilation, generation, writes and final checkout verification are untimed.
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {nativeMemorySelectionDomains,nativeMemorySelectionKeys} from "../src/native-memory-postings.mjs";
import {createNativeProgramLocations,nativeRecoveredLocation,encodeNativeProgramIndex,createNativeSharedProgramIndexCodec,createNativeHashTupleIndex,createNativeSharedMemoryIndexCodec} from "../src/native-program-index.mjs";
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const args=process.argv.slice(2),key=i=>createHash("sha256").update("program-index-benchmark:"+i).digest("hex");
// Isolated index measurements must not load unrelated compiler or
// execution modules. Load the authoring helpers only for their workers.
const {createNativeMemoryPostings,createNativeMemoryRows,nativeTaskId}=
  ["--primary-worker","--primary-metadata","--authenticated-primary","--selection-worker","--selection-index",
    "--shared-selection-worker","--shared-selection-catalog"].includes(args[0])?
    await import("../src/native-agent-memory.mjs"):{};

function memory(){
  const {rss,heapUsed,external,arrayBuffers}=process.memoryUsage();
  let pss,privateBytes;
  try{
    const rollup=readFileSync("/proc/self/smaps_rollup","utf8");
    const value=name=>Number(rollup.match(new RegExp("^"+name+":\\s+(\\d+)","m"))?.[1]??0)*1024;
    pss=value("Pss");privateBytes=value("Private_Clean")+value("Private_Dirty");
  }catch{}
  return {rss,heapUsed,external,arrayBuffers,...(pss===undefined?{}:{pss,privateBytes}),accounted:heapUsed+arrayBuffers};
}
function collect(){
  if(typeof global.gc!=="function")throw new Error("Run index worker with --expose-gc");
  global.gc();global.gc();return memory();
}
const tuple=n=>[1+Math.floor(n/1024),n%64-1,n%8192];
function locationWorker(mode,count,queries,directory,descriptor){
  if(mode.startsWith("tuple-")){
    const index=mode==="tuple-map"?new Map():createNativeHashTupleIndex(3);
    for(let n=0;n<1000;n++){index.set(key(n),tuple(n));assert.deepEqual(index.get(key(n)),tuple(n));}
    index.clear();
    const before=collect(),start=performance.now();
    if(mode.startsWith("tuple-shared")){
      const opened=createNativeSharedMemoryIndexCodec(directory).open(descriptor,0);
      opened.readers.fragments.close();index.attachShared(opened.readers.expressions);
    }else for(let n=0;n<count;n++)index.set(key(n),tuple(n));
    const buildMs=performance.now()-start,after=collect(),order=Array.from({length:queries},(_,n)=>(Math.imul(n+1,2654435761)>>>0)%count),
      requests=order.map(key),at=performance.now();let checksum=0;
    const check=(result,n)=>{
      const expected=tuple(order[n]);
      assert.equal(result[0],expected[0]);assert.equal(result[1],expected[1]);assert.equal(result[2],expected[2]);
      checksum+=result[0]+result[1]+result[2];
    };
    if(mode==="tuple-shared-batched"){
      for(let at=0;at<queries;at+=65536){
        const found=index.getMany(requests.slice(at,at+65536));
        for(let i=0;i<found.length;i++)check(found[i],at+i);
      }
    }else for(let n=0;n<queries;n++)check(index.get(requests[n]),n);
    const lookupMs=performance.now()-at,stats=index.stats?.(),missing=key(count+1);
    assert.equal(index.size,count);assert.equal(index.get(missing),undefined);
    const hot=Array.from({length:128},(_,i)=>key(i%count)),hotStart=performance.now();
    for(let i=0;i<10000;i++)assert.deepEqual(index.get(hot[i%hot.length]),tuple((i%hot.length)%count));
    const hotMs=performance.now()-hotStart;
    index.set(missing,tuple(count+1));assert.deepEqual(index.get(missing),tuple(count+1));
    index.clear();
    return {before,after,delta:Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]])),buildMs,lookupMs,hotMs,checksum,stats};
  }
  const index=mode==="map"?new Map():createNativeProgramLocations();
  // Warm exactly the hash generation and lookup machinery in both workers.
  for(let n=0;n<1000;n++){const k=key(n);index.set(k,nativeRecoveredLocation(n));assert.equal(index.get(k),nativeRecoveredLocation(n));}
  index.clear();
  const before=collect(),start=performance.now();
  if(mode.startsWith("shared")){
    const opened=createNativeSharedProgramIndexCodec(directory).open(descriptor,0,{discriminate:mode!=="shared-original",nativeBatch:mode==="shared-gs-batched"||mode==="shared-gs-wide-batched"});
    index.attachShared(opened.reader);index.appendShared(count);
  }else for(let n=0;n<count;n++)index.set(key(n),nativeRecoveredLocation(n));
  const buildMs=performance.now()-start,after=collect();
  const order=Array.from({length:queries},(_,n)=>(Math.imul(n+1,2654435761)>>>0)%count);
  const requests=order.map(key),at=performance.now();let sum=0;
  if(["shared-batched","shared-authenticated-batched","shared-gs-batched","shared-wide-batched","shared-gs-wide-batched"].includes(mode)){
    const chunk=mode.includes("-wide-")?262144:65536;
    for(let start=0;start<queries;start+=chunk){
      const positions=index.getMany(requests.slice(start,start+chunk));
      for(let i=0;i<positions.length;i++){
        assert.equal(positions[i],nativeRecoveredLocation(order[start+i]));sum+=positions[i];
      }
    }
  }else for(let n=0;n<queries;n++){
    const result=index.get(requests[n]);assert.equal(result,nativeRecoveredLocation(order[n]));sum+=result;
  }
  const lookupMs=performance.now()-at,lookupStats=index.stats?.();
  const absent=Array.from({length:queries},(_,n)=>key(count+n+1)),missStart=performance.now();
  for(const value of absent)assert.equal(index.get(value),undefined);
  const missMs=performance.now()-missStart,missStats=index.stats?.();
  // Repeat the same small hot working set. This distinguishes cacheable
  // agent demand from uniform random index access.
  const hot=Array.from({length:256},(_,i)=>key(i%count)),hotStart=performance.now();
  for(let i=0;i<10000;i++)assert.equal(index.get(hot[i%hot.length]),nativeRecoveredLocation((i%hot.length)%count));
  const hotMs=performance.now()-hotStart;
  for(let n=0;n<count;n+=Math.max(1,Math.floor(count/1000))){
    const k=key(n);index.set(k,n);assert.equal(index.get(k),n);
  }
  assert.equal(index.size,count);
  assert.equal(index.get(key(count+1)),undefined);
  const stats=index.stats?.();index.clear();
  return {before,after,delta:Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]])),
    buildMs,lookupMs,hotMs,missMs,lookupStats,missStats,checksum:sum,stats};
}
// Compare the same fully verified inode and the same mixed batches.
// The mapped route includes the additional native resident process.
async function mappedLocationWorker(mode,count,queries,directory,descriptor){
  const before=collect(),start=performance.now(),
    opened=createNativeSharedProgramIndexCodec(directory).open(descriptor,0),reader=opened.reader;
  let mapped;
  function childPss(){
    if(!mapped)return 0;
    try{
      const text=readFileSync("/proc/"+mapped.pid+"/smaps_rollup","utf8");
      return Number(text.match(/^Pss:\s+(\d+)/m)?.[1]??0)*1024;
    }catch{return 0;}
  }
  try{
    if(mode==="shared-mapped")mapped=await reader.openMappedLookup({capacity:8192,timeout:30000});
    // Establish the resident protocol before measuring demand. The
    // same known key warms the ordinary reader and the mapped file.
    const first=mapped?await mapped.findMany([key(0)]):reader.findMany([key(0)]);
    assert.deepEqual(first,[0]);
    const buildMs=performance.now()-start,after=collect(),openedChildPss=childPss(),
      order=Array.from({length:queries},(_,i)=>(Math.imul(i+1,2654435761)>>>0)%count),
      requests=order.map(key),absent=Array.from({length:queries},(_,i)=>key(count+i+1)),
      baseline=reader.stats(),at=performance.now(),
      positive=mapped?await mapped.findMany(requests):reader.findMany(requests),
      lookupMs=performance.now()-at;
    let checksum=0;
    for(let i=0;i<queries;i++){assert.equal(positive[i],order[i]);checksum+=nativeRecoveredLocation(positive[i]);}
    const lookup=reader.stats(),mappedPositive=mapped?.stats(),missAt=performance.now(),
      misses=mapped?await mapped.findMany(absent):reader.findMany(absent),missMs=performance.now()-missAt;
    assert.ok(misses.every(n=>n===undefined));
    const hot=Array.from({length:10000},(_,i)=>key(i%256%count)),hotAt=performance.now(),
      hits=mapped?await mapped.findMany(hot):reader.findMany(hot),hotMs=performance.now()-hotAt;
    for(let i=0;i<hits.length;i++)assert.equal(hits[i],i%256%count);
    const final=collect(),afterChildPss=childPss(),stats=reader.stats();
    return {buildMs,lookupMs,missMs,hotMs,checksum,
      delta:Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]+(k==="pss"?openedChildPss:0)])),
      afterDemandPss:final.pss===undefined?undefined:final.pss-before.pss+afterChildPss,
      lookupStats:{positionedReads:lookup.reads-baseline.reads,positionedBytes:lookup.bytesRead-baseline.bytesRead,
        ...(mappedPositive?{mapped:mappedPositive}:{}),
        privateReaderBytes:lookup.allocatedBytes,openedChildPss,afterChildPss},
      stats:{positionedReads:stats.reads-baseline.reads,positionedBytes:stats.bytesRead-baseline.bytesRead,
        ...(mapped?{mapped:mapped.stats()}: {})}};
  }finally{reader.close();if(mapped)await mapped.close();}
}
async function locationBenchmark(){
  const count=Number(args[1]??500000),agents=Number(args[2]??4),repeats=Number(args[3]??3),queries=Math.min(count,100000);
  if(![count,agents,repeats].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error("Expected positive index counts");
  const exec=promisify(execFile),file=fileURLToPath(import.meta.url),includeShared=["--shared-locations","--batched-locations","--prefix-locations","--authenticated-locations","--gs-batched-locations","--mapped-locations"].includes(args[0]),
    mappedMode=args[0]==="--mapped-locations",gsBatched=args[0]==="--gs-batched-locations",
    authenticated=args[0]==="--authenticated-locations",
    sharedTuples=args[0]==="--shared-tuple-locations",tupleMode=sharedTuples||args[0]==="--tuple-locations",
    runs=mappedMode?{"shared-window":[],"shared-mapped":[]}:gsBatched?{"shared-batched":[],"shared-wide-batched":[],"shared-gs-wide-batched":[]}:authenticated?{shared:[],"shared-batched":[],"shared-authenticated":[],"shared-authenticated-batched":[]}:tupleMode?{"tuple-map":[],"tuple-packed":[],...(sharedTuples?{"tuple-shared":[],"tuple-shared-batched":[]}: {})}:includeShared?{map:[],compact:[],...(args[0]==="--prefix-locations"?{"shared-original":[]}:{}),shared:[],
      ...(args[0]==="--batched-locations"?{"shared-batched":[]}: {})}:{map:[],compact:[]};
  let directory,descriptor,authenticatedDescriptor;
  try{
    if(sharedTuples){
      directory=mkdtempSync(path.join(tmpdir(),"gs-shared-tuple-bench-"));
      const summaries=Array.from({length:Math.ceil(count/1024)},()=>({kind:"task",goalCount:64})),
        raw=Buffer.from(JSON.stringify({summaries,fragments:{stats:{},locations:[],
          expressions:{stats:{},locations:Array.from({length:count},(_,i)=>[key(i),...tuple(i)])}}})),
        staged=createNativeSharedMemoryIndexCodec(directory,{minObjects:1}).stage(raw,0);
      staged.publish();descriptor=staged.descriptor;
    }else if(includeShared){
      directory=mkdtempSync(path.join(tmpdir(),"gs-shared-index-bench-"));
      const index=createNativeProgramLocations();
      for(let n=0;n<count;n++)index.appendVerified(key(n));
      const rows=[{revision:0,root:key(0),semanticHash:key(0),objectStart:0,objectCount:count}];
      const raw=encodeNativeProgramIndex(rows,index,new Map(),new Map()),codec=createNativeSharedProgramIndexCodec(directory,{minObjects:1});
      const staged=codec.stage(raw,0);staged.publish();descriptor=staged.descriptor;
      if(authenticated){
        const paged=createNativeSharedProgramIndexCodec(directory,{minObjects:1,authenticatedPages:true}).stage(raw,0);
        paged.publish();authenticatedDescriptor=paged.descriptor;
      }
      index.clear();
    }
    for(let i=0;i<repeats;i++)for(const mode of i%2?Object.keys(runs).reverse():Object.keys(runs)){
      const batch=await Promise.all(Array.from({length:agents},async()=>{
        const {stdout}=await exec(process.execPath,["--expose-gc",file,mappedMode?"--mapped-location-worker":"--location-worker",mode,String(count),String(queries),
          ...(mode.startsWith("shared")||mode.startsWith("tuple-shared")?[directory,JSON.stringify(mode.startsWith("shared-authenticated")?authenticatedDescriptor:descriptor)]:[])]);
        return JSON.parse(stdout);
      }));
      assert.ok(batch.every(r=>r.checksum===batch[0].checksum));runs[mode].push(batch);
    }
  }finally{if(directory)rmSync(directory,{recursive:true,force:true});}
  const result=Object.fromEntries(Object.entries(runs).map(([mode,batches])=>{
    const all=batches.flat(),keys=Object.keys(all[0].delta);
    return [mode,{medianPerProcess:Object.fromEntries(keys.map(k=>[k,median(all.map(r=>r.delta[k]))])),
      medianBatch:Object.fromEntries(keys.map(k=>[k,median(batches.map(batch=>batch.reduce((n,r)=>n+r.delta[k],0)))])),
      medianBuildMs:median(all.map(r=>r.buildMs)),medianLookupMs:median(all.map(r=>r.lookupMs)),
      medianHotMs:median(all.map(r=>r.hotMs)),...(!tupleMode?{medianMissMs:median(all.map(r=>r.missMs))}:{}),sample:all[0]}];
  }));
  for(const value of Object.values(result))assert.equal(result[mappedMode?"shared-window":gsBatched?"shared-batched":authenticated?"shared":tupleMode?"tuple-map":"map"].sample.checksum,value.sample.checksum);
  console.log(JSON.stringify({objects:count,agents,repeats,queries,...(descriptor?{sharedFileBytes:descriptor.bytes}:{}),
    ...(authenticatedDescriptor?{authenticatedFileBytes:authenticatedDescriptor.bytes}:{}),result,
    scope:mappedMode?"Same fully verified immutable file and identical positive, absent and hot batch demands in independent processes. Mapped opening includes the shared bootstrap image identity check and resident launch, without a compiler import; PSS adds the native child process. File publication and key generation are excluded from lookup time. The native file mapping does not copy the file into a private index.": "Isolated index benchmark. Independent Node processes use identical SHA-256 keys and exact lookups, generated on demand. Memory sampled after two explicit garbage collections, before query arrays are created. Batch totals sum process baseline deltas, not simultaneous whole-system memory. Accounted is heapUsed plus arrayBuffers; PSS and private bytes are Linux smaps_rollup when available. Shared file creation is untimed; legacy shared open includes a streamed integrity and ordering check, authenticated open checks the directory and metadata with demand-verified data pages. Process PSS excludes the kernel file cache, whose one shared file is reported separately. Lookup time excludes key generation. No compiler, proof, program journal I/O or model inference."},null,2));
}
// Compare replacement of an already shared sorted prefix with a small
// local tail. Both paths start with the same open tables, and include
// serialization, publication and verification. Peak RSS is process-local.
function catalogFixture(count){
  const summaries=Array.from({length:Math.ceil(count/1024)},()=>({kind:"task",goalCount:1024})),
    fragmentAt=i=>[1+Math.floor(i/1024),i%1024],
    nodeAt=i=>[1+Math.floor(i/1024),i%1024-1,i%8192];
  return {summaries,fragmentAt,nodeAt};
}
function catalogWorker(mode,base,tail,directory,descriptor){
  const count=base+tail,{summaries,fragmentAt,nodeAt}=catalogFixture(count),codec=createNativeSharedMemoryIndexCodec(directory,{minObjects:1}),
    fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3),opened=codec.open(descriptor,0);
  fragments.attachShared(opened.readers.fragments);nodes.attachShared(opened.readers.expressions);
  try{
    for(let i=base;i<count;i++){fragments.insert(key(i),fragmentAt(i));nodes.insert(key(i),nodeAt(i));}
    const before=collect(),peakBefore=process.resourceUsage().maxRSS*1024,start=performance.now(),
      fragmentStats={records:summaries.length},nodeStats={uniqueNodes:count};
    let staged,rawBytes;
    if(mode==="legacy"){
      const raw=Buffer.from(JSON.stringify({summaries,fragments:{stats:fragmentStats,
        locations:Array.from(fragments,([key,tuple])=>[key,...tuple]),
        expressions:{stats:nodeStats,locations:Array.from(nodes,([key,tuple])=>[key,...tuple])}}}));
      rawBytes=raw.length;staged=codec.stage(raw,1);
    }else if(mode==="stream"){
      staged=codec.stageDirect({summaries,fragments:{stats:fragmentStats,locations:fragments.sortedSource()},
        expressions:{stats:nodeStats,locations:nodes.sortedSource()}},1);
      rawBytes=staged.rawBytes;
    }else throw new Error("Invalid catalog worker mode");
    let result;
    try{
      result=staged.publish({adopt:true})??codec.open(staged.descriptor,1);
      const elapsedMs=performance.now()-start,peak=process.resourceUsage().maxRSS*1024;
      for(const i of [0,base-1,base,count-1]){
        assert.deepEqual(result.readers.fragments.findTuple(key(i)),fragmentAt(i));
        assert.deepEqual(result.readers.expressions.findTuple(key(i)),nodeAt(i));
      }
      return {elapsedMs,before:before.rss,peakBefore,peak,incrementalPeak:Math.max(0,peak-before.rss),
        rawBytes,fileBytes:staged.bytes,digest:staged.descriptor.digest,metrics:staged.metrics};
    }finally{result?.reader.close();staged?.discard?.();}
  }finally{fragments.clear();nodes.clear();opened.reader.close();}
}
async function catalogBenchmark(){
  const base=Number(args[1]??500000),tail=Number(args[2]??5000),repeats=Number(args[3]??3);
  if(![base,tail,repeats].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error("Invalid catalog benchmark dimensions");
  const root=mkdtempSync(path.join(tmpdir(),"gs-catalog-update-bench-")),exec=promisify(execFile),script=fileURLToPath(import.meta.url),
    runs={legacy:[],stream:[]};
  try{
    const {summaries,fragmentAt,nodeAt}=catalogFixture(base),f=createNativeHashTupleIndex(2),n=createNativeHashTupleIndex(3);
    for(let i=0;i<base;i++){f.insert(key(i),fragmentAt(i));n.insert(key(i),nodeAt(i));}
    const staged=createNativeSharedMemoryIndexCodec(root,{minObjects:1}).stageDirect({summaries,
      fragments:{stats:{records:summaries.length},locations:f.sortedSource()},
      expressions:{stats:{uniqueNodes:base},locations:n.sortedSource()}},0);
    try{staged.publish();}finally{staged.discard();f.clear();n.clear();}
    for(let i=0;i<repeats;i++)for(const mode of i%2?["stream","legacy"]:["legacy","stream"]){
      const {stdout}=await exec(process.execPath,["--expose-gc",script,"--catalog-worker",mode,String(base),String(tail),
        root,JSON.stringify(staged.descriptor)]);
      runs[mode].push(JSON.parse(stdout));
      // Remove only this benchmark's replacement, not the common source.
      rmSync(path.join(root,".index-0000000000000001-"+runs[mode].at(-1).digest+".bin"));
    }
    const all=Object.values(runs).flat();
    for(const run of all){
      assert.equal(run.digest,all[0].digest);assert.equal(run.rawBytes,all[0].rawBytes);assert.equal(run.fileBytes,all[0].fileBytes);
    }
    console.log(JSON.stringify({base,tail,repeats,median:Object.fromEntries(Object.entries(runs).map(([mode,rows])=>
      [mode,Object.fromEntries(["elapsedMs","before","peakBefore","peak","incrementalPeak","rawBytes","fileBytes"].map(k=>[k,median(rows.map(r=>r[k]))]))])),
      digest:all[0].digest,metrics:runs.stream[0].metrics,
      scope:"Independent workers replace the same immutable shared prefix in two tuple domains, with the same new tail. Includes serialization, sort/merge, publication and independent verification; common source open and tail creation untimed. Peak RSS is process lifetime max, baseline measured after two GCs. Synthetic exact coordinates, not full agent work."},null,2));
  }finally{rmSync(root,{recursive:true,force:true});}
}
function selectionWorker(mode,count){
  const rows=Array.from({length:count},(_,i)=>({id:key(i),sequence:i+1})),
    groupKeys=Array.from({length:Math.ceil(count/4)},(_,i)=>key(count+i)),
    primary=new Map(rows.map(row=>[row.id,row])),names=["revision","kind","function","goal","task"],
    groups=mode==="sets"?names.map(()=>new Map()):names.map(()=>createNativeMemoryPostings());
  function keys(i){return [Math.floor(i/4),i%2,i%128,groupKeys[i%Math.min(1000,groupKeys.length)],groupKeys[Math.floor(i/4)]];}
  const bySequence=[];
  // Retain identical primary state in both workers even if the JIT
  // proves one query path no longer needs its original dictionary.
  globalThis.selectionBenchmarkRoots={rows,groupKeys,primary,groups,bySequence};
  const before=collect(),started=performance.now();
  for(let i=0;i<count;i++){
    const row=rows[i],fields=keys(i);
    if(mode==="packed")bySequence.push(row);
    for(let g=0;g<groups.length;g++){
      if(mode==="sets"){
        let set=groups[g].get(fields[g]);
        if(!set)groups[g].set(fields[g],set=new Set());
        set.add(row.id);
      }else groups[g].append(fields[g],row.sequence);
    }
  }
  const buildMs=performance.now()-started,after=collect(),at=performance.now();
  let checksum=0;
  for(let i=0;i<10000;i++){
    const n=(Math.imul(i+1,2654435761)>>>0)%count,fields=keys(n),
      task=groups[4].get(fields[4]),fn=groups[2].get(fields[2]),kind=groups[1].get(fields[1]);
    for(const value of task)if(fn.has(value)&&kind.has(value)){
      const row=mode==="sets"?primary.get(value):bySequence[value-1];
      assert.equal(row,rows[n]);checksum+=row.sequence;
    }
  }
  assert.ok(checksum>0);
  const queryMs=performance.now()-at;
  assert.equal(primary.size,count);assert.equal(primary.get(rows.at(-1).id),rows.at(-1));
  return {buildMs,queryMs,checksum,before,after,delta:Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]])),
    ...(mode==="packed"?{postings:groups.map(g=>g.stats())}:{})};
}
async function selectionBenchmark(){
  const count=Number(args[1]??250000),repeats=Number(args[2]??3);
  if(![count,repeats].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error("Invalid selection benchmark dimensions");
  const runs={sets:[],packed:[]},exec=promisify(execFile),script=fileURLToPath(import.meta.url);
  for(let i=0;i<repeats;i++)for(const mode of i%2?["packed","sets"]:["sets","packed"]){
    const {stdout}=await exec(process.execPath,["--expose-gc",script,"--selection-worker",mode,String(count)]);
    runs[mode].push(JSON.parse(stdout));
  }
  const all=Object.values(runs).flat();
  for(const row of all)assert.equal(row.checksum,all[0].checksum);
  console.log(JSON.stringify({records:count,repeats,postings:count*5,
    result:Object.fromEntries(Object.entries(runs).map(([mode,rows])=>[mode,{
      buildMs:median(rows.map(r=>r.buildMs)),queryMs:median(rows.map(r=>r.queryMs)),
      memory:median(rows.map(r=>r.delta.accounted)),pss:median(rows.map(r=>r.delta.pss)),
      baseline:median(rows.map(r=>r.before.accounted)),after:median(rows.map(r=>r.after.accounted)),
      checksum:rows[0].checksum,...(rows[0].postings?{storage:rows[0].postings}:{})}])),
    scope:"Independent workers retain identical primary identities and groups before the baseline. Measures five secondary selection indexes, including the new ordinal-to-row reference array, after two GCs. Synthetic groups and exact three-filter intersection; not whole agent memory or shared metadata."},null,2));
}
// Compare the same full logical summary rows in the original metadata
// representation and in the paged primary catalog. No agent bodies or
// secondary selection indexes participate in this isolated measurement.
const primaryBaseline=key(-1);
function primaryRow(i){
  const revision=Math.floor(i/2),goalsHash=key(-revision-2),taskId=nativeTaskId(revision,primaryBaseline,goalsHash);
  return i%2?{kind:"handoff",id:key(i),revision,baseline:primaryBaseline,goalsHash,
    candidate:key(i+1000000000),taskId,functions:["f"+(revision%128)],operationCount:1}:
    {kind:"task",id:taskId,revision,baseline:primaryBaseline,goalsHash,functions:["f"+(revision%128)],goalCount:1};
}
function primaryWorker(mode,count,directory,descriptor){
  const before=collect(),start=performance.now(),codec=createNativeSharedMemoryIndexCodec(directory,{minObjects:1});
  let opened=codec.open(descriptor,0),rows,map,shared;
  const attachmentOpenMs=performance.now()-start,opening=opened.readers.summaries?.stats();
  try{
    opened.readers.fragments.close();opened.readers.expressions.close();
    if(mode==="legacy"){
      rows=opened.metadata.summaries;map=new Map();
      for(let i=0;i<rows.length;i++)map.set(rows[i].id,{sequence:i+1,summary:rows[i]});
    }else if(mode.startsWith("shared")){
      shared=createNativeMemoryRows();shared.attachShared(opened.readers.summaries,opened.readers.identities);
      let sequence=0;
      for(const summary of opened.metadata.summaries)shared.set(summary.id,{sequence:++sequence,summary});
    }else throw new Error("Invalid primary worker mode");
    // Keep exactly the resident data structures live during GC.
    opened=undefined;globalThis.primaryBenchmarkRoots={rows,map,shared};
    const openMs=performance.now()-start,after=collect(),peak=process.resourceUsage().maxRSS*1024;
    const queries=Array.from({length:1024},(_,i)=>{
      const ordinal=(Math.imul(i+1,2654435761)>>>0)%count;return {ordinal,row:primaryRow(ordinal)};
    });
    const at=performance.now();let checksum=0;
    for(const {ordinal,row} of queries){
      const actual=mode==="legacy"?map.get(row.id):shared.get(row.id);
      assert.equal(actual.sequence,ordinal+1);assert.deepEqual(actual.summary,row);checksum+=actual.sequence;
    }
    const lookupMs=performance.now()-at,beforeBatch=shared?.stats().sharedPages.reads??0;
    // Interleave several demands into the same pages so the benchmark
    // distinguishes a coalesced request from repeated isolated reads.
    const batchQueries=[];
    for(let pass=0;pass<4;pass++)for(const {ordinal} of queries){
      const i=(ordinal-ordinal%8+pass)%count;batchQueries.push({ordinal:i,row:primaryRow(i)});
    }
    const batchAt=performance.now(),found=mode==="legacy"?batchQueries.map(({row})=>map.get(row.id)):
      shared.getMany(batchQueries.map(({row})=>row.id));
    let batchChecksum=0;
    for(let i=0;i<found.length;i++){
      assert.equal(found[i].sequence,batchQueries[i].ordinal+1);assert.deepEqual(found[i].summary,batchQueries[i].row);
      batchChecksum+=found[i].sequence;
    }
    const batchMs=performance.now()-batchAt,batchReads=(shared?.stats().sharedPages.reads??0)-beforeBatch,
      scanStart=performance.now();
    let scanned=0,scanChecksum=0;
    for(const row of mode==="legacy"?rows:(function*(){for(const entry of shared.values())yield entry.summary;})()){
      scanChecksum+=row.revision+(row.kind==="task"?1:2);scanned++;
    }
    assert.equal(scanned,count);
    return {openMs,attachmentOpenMs,opening,lookupMs,batchMs,batchReads,batchChecksum,scanMs:performance.now()-scanStart,checksum,scanChecksum,
      peak,delta:Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]])),
      ...(shared?{stats:shared.stats()}:{})};
  }finally{opened?.reader.close();shared?.clear();}
}
async function primaryBenchmark(){
  const count=Number(args[1]??100000),agents=Number(args[2]??4),repeats=Number(args[3]??3);
  if(![count,agents,repeats].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error("Invalid primary benchmark dimensions");
  const root=mkdtempSync(path.join(tmpdir(),"gs-primary-index-bench-")),exec=promisify(execFile),script=fileURLToPath(import.meta.url),
    codec=createNativeSharedMemoryIndexCodec(root,{minObjects:1}),
    authenticated=args[0]==="--authenticated-primary",
    sizes=(args[4]??(authenticated?"16":"64,16,8")).split(",").map(Number),
    runs=authenticated?Object.fromEntries(sizes.flatMap(size=>[["shared"+size,[]],["shared-authenticated"+size,[]]])):
      {legacy:[],...Object.fromEntries(sizes.map(size=>["shared"+size,[]]))},
    locations=createNativeProgramLocations(),fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3);
  try{
    const rows=Array.from({length:count},(_,i)=>primaryRow(i));
    for(const row of rows)locations.appendVerified(row.id);
    fragments.insert(key(-1000000000),[1,0]);
    const source={summaries:rows,fragments:{stats:{},locations:fragments.sortedSource()},
      expressions:{stats:{},locations:nodes.sortedSource()}};
    const descriptors={};
    function publish(mode,snapshot){
      const selected=mode.startsWith("shared-authenticated")?
        createNativeSharedMemoryIndexCodec(root,{minObjects:1,authenticatedPages:true}):codec;
      const stage=selected.stageDirect(snapshot,0);
      try{stage.publish();descriptors[mode]=stage.descriptor;}finally{stage.discard();}
    }
    if(!authenticated)publish("legacy",source);
    for(const size of sizes){
      const snapshot={...source,pagedSummaries:true,primary:locations.sortedSource(),summaryPageSize:size};
      publish("shared"+size,snapshot);
      if(authenticated)publish("shared-authenticated"+size,snapshot);
    }
    locations.clear();fragments.clear();nodes.clear();rows.length=0;
    const modes=Object.keys(runs);
    for(let i=0;i<repeats;i++)for(const mode of i%2?modes.slice().reverse():modes){
      const batch=await Promise.all(Array.from({length:agents},()=>exec(process.execPath,["--expose-gc",script,
        "--primary-worker",mode,String(count),root,JSON.stringify(descriptors[mode])])));
      runs[mode].push(batch.map(({stdout})=>JSON.parse(stdout)));
    }
    const all=Object.values(runs).flat(2);
    for(const row of all){assert.equal(row.checksum,all[0].checksum);assert.equal(row.scanChecksum,all[0].scanChecksum);
      assert.equal(row.batchChecksum,all[0].batchChecksum);}
    console.log(JSON.stringify({records:count,agents,repeats,queries:1024,
      result:Object.fromEntries(Object.entries(runs).map(([mode,batches])=>{
        const rows=batches.flat(),sum=(batch,k)=>batch.reduce((n,r)=>n+r.delta[k],0);
        return [mode,{openMs:median(rows.map(r=>r.openMs)),attachmentOpenMs:median(rows.map(r=>r.attachmentOpenMs)),
          ...(rows[0].opening?{opening:rows[0].opening}:{}),lookupMs:median(rows.map(r=>r.lookupMs)),
          batchMs:median(rows.map(r=>r.batchMs)),batchReads:median(rows.map(r=>r.batchReads)),
          scanMs:median(rows.map(r=>r.scanMs)),memory:median(batches.map(b=>sum(b,"accounted"))),
          pss:median(batches.map(b=>sum(b,"pss"))),fileBytes:descriptors[mode].bytes,peakRSS:median(rows.map(r=>r.peak)),
          ...(rows[0].stats?{sample:rows[0].stats}:{})}];
      })),scope:"Independent processes load identical synthetic task/handoff summaries from the old full metadata attachment or the paged primary attachment. Includes either full or demand verification and constructing the primary lookup; attachmentOpenMs separately measures opening the attachment before reconstructing the primary lookup. Excludes secondary selection indexes, journal replay and model work. Resident incremental heapUsed plus arrayBuffers and PSS sampled after two GCs; PSS excludes the kernel file cache. File creation untimed. Exact random lookup and full sequential scan checksums agree."},null,2));
  }finally{locations.clear();fragments.clear();nodes.clear();rmSync(root,{recursive:true,force:true});}
}
const selectionHistory={projectIdentity:key(-2000000000),revisionHash:()=>primaryBaseline,
  recordHash:revision=>key(-3000000000-revision)};
function sharedSelectionWorker(mode,count,root,descriptor){
  const before=collect(),start=performance.now(),codec=createNativeSharedMemoryIndexCodec(root,{minObjects:1,
      ...(mode==="validated"?{history:selectionHistory}:{})}),
    opened=codec.open(descriptor,0),primary=createNativeMemoryRows(),selection=opened.readers.selections,
    domains=Object.fromEntries(nativeMemorySelectionDomains.map(name=>[name,
      mode==="local"?createNativeMemoryPostings():selection.domain(name)]));
  try{
    primary.attachShared(opened.readers.summaries,opened.readers.identities);
    let sequence=0;
    if(mode==="validated"){
      assert.ok(opened.readers.summaries.historyValidation);
      primary.exposeValidatedPrefix(count);sequence=count;
    }else for(const summary of opened.metadata.summaries){
      primary.set(summary.id,{sequence:++sequence,summary});
      if(mode==="local")for(const [domain,value] of nativeMemorySelectionKeys(summary))domains[domain].append(value,sequence);
    }
    assert.equal(sequence,count);
    const summaryPagesRead=opened.readers.summaries.stats().reads;
    opened.readers.fragments.close();opened.readers.expressions.close();
    globalThis.selectionCatalogRoots={primary,domains,selection};
    const buildMs=performance.now()-start,after=collect(),queries=Array.from({length:2048},(_,i)=>
      primaryRow((Math.imul(i+1,2654435761)>>>0)%count)),at=performance.now();
    let checksum=0;
    for(const row of queries){
      const revision=domains.byRevision.get(row.revision),fn=domains.byFunction.get(row.functions[0]),
        goal=domains.byGoal.get(row.goalsHash),task=domains.byTask.get(row.taskId??row.id);
      for(const n of revision)if(fn.has(n)&&goal.has(n))checksum+=n;
      for(const n of task)if(goal.has(n))checksum+=n;
      checksum+=fn.size+goal.size+task.size;
    }
    const queryMs=performance.now()-at,pointStorage=selection?.stats(),batchAt=performance.now(),
      revisionGroups=domains.byRevision.getMany(queries.map(row=>row.revision)),
      functionGroups=domains.byFunction.getMany(queries.map(row=>row.functions[0])),
      goalGroups=domains.byGoal.getMany(queries.map(row=>row.goalsHash)),
      taskGroups=domains.byTask.getMany(queries.map(row=>row.taskId??row.id));
    let batchChecksum=0;
    for(let i=0;i<queries.length;i++){
      const revision=revisionGroups[i],fn=functionGroups[i],goal=goalGroups[i],task=taskGroups[i];
      for(const n of revision)if(fn.has(n)&&goal.has(n))batchChecksum+=n;
      for(const n of task)if(goal.has(n))batchChecksum+=n;
      batchChecksum+=fn.size+goal.size+task.size;
    }
    const batchMs=performance.now()-batchAt;
    assert.equal(batchChecksum,checksum);
    return {buildMs,queryMs,batchMs,checksum,summaryPagesRead,
      delta:Object.fromEntries(Object.keys(after).map(k=>[k,after[k]-before[k]])),
      ...(selection?{shared:selection.stats(),pointStorage}:{}),
      groups:Object.fromEntries(nativeMemorySelectionDomains.map(name=>[name,domains[name].stats()]))};
  }finally{opened.reader.close();primary.clear();}
}
async function sharedSelectionBenchmark(){
  const count=Number(args[1]??100000),agents=Number(args[2]??4),repeats=Number(args[3]??3);
  if(![count,agents,repeats].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error("Invalid shared selection benchmark dimensions");
  const root=mkdtempSync(path.join(tmpdir(),"gs-selection-catalog-bench-")),exec=promisify(execFile),script=fileURLToPath(import.meta.url),
    codec=createNativeSharedMemoryIndexCodec(root,{minObjects:1,authenticatedPages:true,history:selectionHistory}),
    keys=createNativeProgramLocations(),fragments=createNativeHashTupleIndex(2),nodes=createNativeHashTupleIndex(3),
    descriptors={},runs={local:[],shared:[],validated:[]};
  try{
    const summaries=Array.from({length:count},(_,i)=>primaryRow(i));
    for(const row of summaries)keys.appendVerified(row.id);
    const snapshot={summaries,pagedSummaries:true,summaryPageSize:16,primary:keys.sortedSource(),
      fragments:{stats:{},locations:fragments.sortedSource()},expressions:{stats:{},locations:nodes.sortedSource()}};
    for(const mode of ["local","shared"]){
      const staged=codec.stageDirect({...snapshot,sharedSelections:mode==="shared"},0);
      try{staged.publish();descriptors[mode]=staged.descriptor;}finally{staged.discard();}
    }
    descriptors.validated=descriptors.shared;summaries.length=0;keys.clear();
    const modes=Object.keys(runs);
    for(let i=0;i<repeats;i++)for(const mode of i%2?modes.slice().reverse():modes){
      const batch=await Promise.all(Array.from({length:agents},()=>exec(process.execPath,["--expose-gc",script,
        "--shared-selection-worker",mode,String(count),root,JSON.stringify(descriptors[mode])])));
      runs[mode].push(batch.map(({stdout})=>JSON.parse(stdout)));
    }
    const all=Object.values(runs).flat(2);
    for(const row of all)assert.equal(row.checksum,all[0].checksum);
    console.log(JSON.stringify({records:count,agents,repeats,queries:2048,checksum:all[0].checksum,
      result:Object.fromEntries(Object.entries(runs).map(([mode,batches])=>{
        const rows=batches.flat(),sum=(batch,k)=>batch.reduce((n,r)=>n+r.delta[k],0);
        return [mode,{buildMs:median(rows.map(r=>r.buildMs)),queryMs:median(rows.map(r=>r.queryMs)),
          batchMs:median(rows.map(r=>r.batchMs)),summaryPagesRead:median(rows.map(r=>r.summaryPagesRead)),
          memory:median(batches.map(b=>sum(b,"accounted"))),pss:median(batches.map(b=>sum(b,"pss"))),
          fileBytes:descriptors[mode].bytes,groups:rows[0].groups,...(rows[0].shared?{shared:rows[0].shared,pointStorage:rows[0].pointStorage}:{})}];
      })),scope:"Identical synthetic summaries and exact mixed filters in independent workers: local groups, shared groups with row reconstruction, and the same shared groups with an authenticated synthetic program-history commitment. Excludes model and journal replay. Memory is summed incremental heapUsed plus arrayBuffers after two GCs; PSS excludes kernel file cache. Both point and batch timings exclude demand construction; batch demand follows the identical point queries. Checksums agree. File creation untimed."},null,2));
  }finally{keys.clear();fragments.clear();nodes.clear();rmSync(root,{recursive:true,force:true});}
}
if(args[0]==="--shared-selection-worker"){
  console.log(JSON.stringify(sharedSelectionWorker(args[1],Number(args[2]),args[3],JSON.parse(args[4]))));
}else if(args[0]==="--shared-selection-catalog"){
  await sharedSelectionBenchmark();
}else if(args[0]==="--primary-worker"){
  console.log(JSON.stringify(primaryWorker(args[1],Number(args[2]),args[3],JSON.parse(args[4]))));
}else if(["--primary-metadata","--authenticated-primary"].includes(args[0])){
  await primaryBenchmark();
}else if(args[0]==="--selection-worker"){
  console.log(JSON.stringify(selectionWorker(args[1],Number(args[2]))));
}else if(args[0]==="--selection-index"){
  await selectionBenchmark();
}else if(args[0]==="--catalog-worker"){
  console.log(JSON.stringify(catalogWorker(args[1],Number(args[2]),Number(args[3]),args[4],JSON.parse(args[5]))));
}else if(args[0]==="--catalog-checkpoint"){
  await catalogBenchmark();
}else if(args[0]==="--mapped-location-worker"){
  console.log(JSON.stringify(await mappedLocationWorker(args[1],Number(args[2]),Number(args[3]),args[4],JSON.parse(args[5]))));
}else if(args[0]==="--location-worker"){
  console.log(JSON.stringify(locationWorker(args[1],Number(args[2]),Number(args[3]),args[4],args[5]?JSON.parse(args[5]):undefined)));
}else if(["--locations","--shared-locations","--batched-locations","--prefix-locations","--tuple-locations","--shared-tuple-locations","--authenticated-locations","--gs-batched-locations","--mapped-locations"].includes(args[0])){
  await locationBenchmark();
}else{
const [{compileNative},{nativeGraphSchema},{openNativeProgramJournal}]=await Promise.all([
  import("../src/native-language.mjs"),import("../src/native-program-codec.mjs"),import("../src/native-program-journal.mjs")]);
const compare=args[0]==="--compare-locations",parameters=compare?args.slice(1):args;
const count=Number(parameters[0]??512),revisions=Number(parameters[1]??128),repeats=Number(parameters[2]??5);
if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(revisions)||revisions<32||
  !Number.isSafeInteger(repeats)||repeats<1)throw new Error("Expected positive function/repeat counts and at least 32 revisions");
const root=mkdtempSync(path.join(tmpdir(),"gs-program-index-bench-")),directory=path.join(root,"project");
const values=Array.from({length:count},(_,i)=>i),hashes=[];
const make=()=>compileNative(values.map((v,i)=>"fn f"+i+"(x:int) -> int ensures result >= x = x+"+v+";").join("\n"),{schema:nativeGraphSchema});
const options={indexCheckpointMinRecords:32};
let store;

try{
  store=openNativeProgramJournal(directory,{...options,indexCheckpoints:false});
  let p=make();store.initialize(p);hashes.push(p.semanticHash);
  for(let n=1;n<=revisions;n++){
    values[(n-1)%count]=count+n;p=make();store.commit(n-1,p);hashes.push(p.semanticHash);
  }
  const expected=store.stats();store.close();store=undefined;
  function run(enabled,compactLocations=true){
    const start=performance.now(),s=openNativeProgramJournal(directory,{...options,indexCheckpoints:enabled,compactLocations});
    try{
      const stats=s.stats(),openedMs=performance.now()-start;
      assert.deepEqual(stats,expected);
      const index=s.storage();
      const queryStarted=performance.now(),context=s.context({indices:[count-1],mode:"implementation"});
      const contextMs=performance.now()-queryStarted;
      assert.equal(context.total,1);
      assert.equal(context.functions[0].name,"f"+(count-1));
      const checkStarted=performance.now();
      assert.equal(s.head().program.semanticHash,hashes[revisions]);
      const headMs=performance.now()-checkStarted;
      for(const n of [0,Math.floor(revisions/2),revisions])assert.equal(s.checkout(n).program.semanticHash,hashes[n]);
      return {openedMs,contextMs,headMs,storage:index.program,index:index.programIndex};
    }finally{s.close();}
  }
  const build=run(true),runs={replay:[],recovered:[],...(compare?{mapRecovered:[]}: {})};
  for(let i=0;i<repeats;i++){
    const modes=Object.keys(runs),order=i%2?modes.reverse():modes;
    for(const mode of order)runs[mode].push(run(mode!=="replay",mode!=="mapRecovered"));
  }
  if(build.index.recovery?.status==="created")for(const r of runs.recovered){
    assert.equal(r.index.recovery.status,"reused");
    assert.equal(r.index.lastReplay.records,revisions%32);
  }
  console.log(JSON.stringify({functions:count,revisions,repeats,objects:expected.objects,build,
    medianMs:Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,{open:median(v.map(r=>r.openedMs)),context:median(v.map(r=>r.contextMs)),decodeHead:median(v.map(r=>r.headMs))}])),
    sample:Object.fromEntries(Object.entries(runs).map(([mode,values])=>[mode,values[0]])),
    scope:"Same local graph journal; warm filesystem cache, alternating reads, exact historical root checks. Index construction separately measured. Open includes journal initialization, genesis and verified prefix or full record replay; head decode is separate. Excludes compiler, edits, proof time and model inference. Checkpoint bytes separate from journal bytes."},null,2));
}finally{store?.close();rmSync(root,{recursive:true,force:true});}
}

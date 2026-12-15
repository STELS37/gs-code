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
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {openNativeProgramJournal} from "../src/native-program-journal.mjs";
import {createNativeProgramLocations,nativeRecoveredLocation,encodeNativeProgramIndex,createNativeSharedProgramIndexCodec,createNativeHashTupleIndex,createNativeSharedMemoryIndexCodec} from "../src/native-program-index.mjs";
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const args=process.argv.slice(2),key=i=>createHash("sha256").update("program-index-benchmark:"+i).digest("hex");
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
    const opened=createNativeSharedProgramIndexCodec(directory).open(descriptor,0,{discriminate:mode!=="shared-original"});
    index.attachShared(opened.reader);index.appendShared(count);
  }else for(let n=0;n<count;n++)index.set(key(n),nativeRecoveredLocation(n));
  const buildMs=performance.now()-start,after=collect();
  const order=Array.from({length:queries},(_,n)=>(Math.imul(n+1,2654435761)>>>0)%count);
  const requests=order.map(key),at=performance.now();let sum=0;
  if(mode==="shared-batched"){
    const chunk=65536;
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
async function locationBenchmark(){
  const count=Number(args[1]??500000),agents=Number(args[2]??4),repeats=Number(args[3]??3),queries=Math.min(count,100000);
  if(![count,agents,repeats].every(n=>Number.isSafeInteger(n)&&n>0))throw new Error("Expected positive index counts");
  const exec=promisify(execFile),file=fileURLToPath(import.meta.url),includeShared=["--shared-locations","--batched-locations","--prefix-locations"].includes(args[0]),
    sharedTuples=args[0]==="--shared-tuple-locations",tupleMode=sharedTuples||args[0]==="--tuple-locations",
    runs=tupleMode?{"tuple-map":[],"tuple-packed":[],...(sharedTuples?{"tuple-shared":[],"tuple-shared-batched":[]}: {})}:includeShared?{map:[],compact:[],...(args[0]==="--prefix-locations"?{"shared-original":[]}:{}),shared:[],
      ...(args[0]==="--batched-locations"?{"shared-batched":[]}: {})}:{map:[],compact:[]};
  let directory,descriptor;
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
      const staged=codec.stage(raw,0);staged.publish();descriptor=staged.descriptor;index.clear();
    }
    for(let i=0;i<repeats;i++)for(const mode of i%2?Object.keys(runs).reverse():Object.keys(runs)){
      const batch=await Promise.all(Array.from({length:agents},async()=>{
        const {stdout}=await exec(process.execPath,["--expose-gc",file,"--location-worker",mode,String(count),String(queries),
          ...(mode.startsWith("shared")||mode.startsWith("tuple-shared")?[directory,JSON.stringify(descriptor)]:[])]);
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
  for(const value of Object.values(result))assert.equal(result[tupleMode?"tuple-map":"map"].sample.checksum,value.sample.checksum);
  console.log(JSON.stringify({objects:count,agents,repeats,queries,...(descriptor?{sharedFileBytes:descriptor.bytes}:{}),result,
    scope:"Isolated index benchmark. Independent Node processes use identical SHA-256 keys and exact lookups, generated on demand. Memory sampled after two explicit garbage collections, before query arrays are created. Batch totals sum process baseline deltas, not simultaneous whole-system memory. Accounted is heapUsed plus arrayBuffers; PSS and private bytes are Linux smaps_rollup when available. Shared file creation is untimed; shared open includes a streamed integrity and ordering check. Process PSS excludes the kernel file cache, whose one shared file is reported separately. Lookup time excludes key generation. No compiler, proof, program journal I/O or model inference."},null,2));
}
if(args[0]==="--location-worker"){
  console.log(JSON.stringify(locationWorker(args[1],Number(args[2]),Number(args[3]),args[4],args[5]?JSON.parse(args[5]):undefined)));
}else if(["--locations","--shared-locations","--batched-locations","--prefix-locations","--tuple-locations","--shared-tuple-locations"].includes(args[0])){
  await locationBenchmark();
}else{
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

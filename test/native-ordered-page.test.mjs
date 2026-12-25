import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {nativeOrderedPageBound} from "../src/native-ordered-page.mjs";
import {persistentNativeOrderedSequence,nativeOrderedSequenceSplices,nativeOrderedSequenceSplice,nativeSequenceOrderedBound,nativeOrderedStorageStats,nativeSequenceValues,nativeSequenceAt,describeNativeSequenceSharing} from "../src/native-persistent-sequence.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeRelations} from "../src/native-relations.mjs";
const source=readFileSync(new URL("../src/selfhost/ordered-page.gs",import.meta.url),"utf8");
const safe=9007199254740991n;
function oracle(a,value,stride=1,upper=false){
  let lo=0,hi=Math.ceil(a.length/stride);
  while(lo<hi){const m=Math.floor((lo+hi)/2),v=a[m*stride];if(v<value||upper&&v===value)lo=m+1;else hi=m;}
  return Math.min(a.length,lo*stride);
}
function random(seed){return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};}
test("ordered page GS seed reproduces and computes exact lower/upper insertion ranks",()=>{
  const p=compileNative(source),targets=bootstrapTargets.filter(t=>t.source==="selfhost/ordered-page.gs");
  assert.equal(targets.length,2);
  for(const target of targets)assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const next=random(71);
  for(let i=0;i<1500;i++){
    const size=1+next(128),stride=1+next(2),start=stride===2?next(2):0,n=Math.max(0,Math.ceil((size-start)/stride));
    const offset=i%5===0?4000000000n:i%7===0?-safe:0n;
    const a=Array.from({length:size},(_,j)=>offset+BigInt(Math.floor(j/stride)*3));
    const needle=offset+BigInt(next(390)),upper=next(2)===1;
    const values=BigInt64Array.from(a),view={length:size,copyTo:target=>target.set(values)};
    const expected=oracle(a.slice(start),needle,stride,upper);
    // Rank rather than coordinate: the final insertion may fall just
    // beyond an odd last lane.
    const rank=Math.min(n,Math.ceil(expected/stride));
    assert.equal(nativeOrderedPageBound(view,needle,start,stride,n,upper),rank);
    if(offset===0n){
      const narrow=Int32Array.from(a,Number);
      assert.equal(nativeOrderedPageBound({length:size,kind:"s32",copyTo:t=>t.set(narrow)},needle,start,stride,n,upper),rank);
    }
    if(i<20)assert.equal(runNativeProgram(p,"ordered_page_bound",{values:a,needle,start,stride,n,upper}),BigInt(rank));
  }
});
test("packed ordered storage shares immutable pages, handles wide values and odd interleaved splits",()=>{
  const a=Array.from({length:10001},(_,i)=>BigInt(i*3-15000)),initial=persistentNativeOrderedSequence(a.slice());
  const first=nativeOrderedStorageStats(initial);
  assert.equal(first.packedBytes,a.length*4);assert.equal(first.wideCells,0);
  assert.ok(first.estimatedBytes<100000);
  const metrics={},versions=[initial];let s=initial;
  const next=random(323);
  for(let i=0;i<180;i++){
    const value=i%17===0?BigInt(i+1)*10n**25n:BigInt(next(50000)-25000),at=oracle(a,value);
    const found=a[at]===value,remove=found?1:0,insert=found?[]:[value];
    const before=s,old=a.slice();s=nativeOrderedSequenceSplice(s,at,remove,insert);
    a.splice(at,remove,...insert);
    assert.deepEqual(Array.from(before),old);
    if(i%30===0)versions.push(s);
    for(const needle of [value,BigInt(next(50000)-25000),-safe-1n,safe+1n])for(const upper of [false,true])
      assert.equal(nativeSequenceOrderedBound(s,needle,{upper,pageBound:nativeOrderedPageBound,metrics}),oracle(a,needle,1,upper));
  }
  assert.ok(metrics.machinePages>0&&metrics.treeNodes>0);
  assert.equal(nativeOrderedStorageStats(s).packedCells+nativeOrderedStorageStats(s).wideCells,a.length);
  assert.ok(nativeOrderedStorageStats(s).wideCells>0);
  const sharing=describeNativeSequenceSharing(versions);
  assert.ok(sharing.physicalCells<sharing.logicalCells/2,JSON.stringify(sharing));
  assert.deepEqual(Array.from(nativeSequenceValues(s,23,121,true)),a.slice(23,121).reverse());
  const interleaved=Array.from({length:513},(_,i)=>[BigInt(i*7-2000),BigInt(i%13+1)]).flat();
  let pairs=persistentNativeOrderedSequence(interleaved.slice());
  // Build irregular page boundaries through insertions/removals of
  // two-cell records and updates of an individual count cell.
  for(let i=0;i<160;i++){
    const value=BigInt(next(4600)-2200),at=oracle(interleaved,value,2);
    if(interleaved[at]===value){
      pairs=nativeOrderedSequenceSplice(pairs,at+1,1,[99n]);interleaved[at+1]=99n;
    }else{
      pairs=nativeOrderedSequenceSplice(pairs,at,0,[value,1n]);interleaved.splice(at,0,value,1n);
    }
    for(const upper of [false,true])for(const v of [value,BigInt(next(4600)-2200)])
      assert.equal(nativeSequenceOrderedBound(pairs,v,{stride:2,upper,pageBound:nativeOrderedPageBound}),oracle(interleaved,v,2,upper));
  }
  assert.deepEqual(Array.from(pairs),interleaved);
  const edits=[{at:1,remove:2,insert:[-2n,-1n]},{at:500,remove:1,insert:[]},{at:a.length,remove:0,insert:[10n**30n]}];
  const expected=a.slice();for(const e of edits.slice().reverse())expected.splice(e.at,e.remove,...e.insert);
  assert.deepEqual(Array.from(nativeOrderedSequenceSplices(s,edits)),expected);
});
const linux=process.platform==="linux"&&process.arch==="x64";
test("packed ordered bound executes as a verified standalone GS Linux image",{skip:!linux},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"safe64",recordExtent:128,
    entryDomains:{needle:[-Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER],start:[0,1],stride:[1,2],n:[0,128]}}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"ordered_page_bound",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"ordered_page_bound",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-index-page-"));
  try{
    const file=join(dir,"bound");writeFileSync(file,image,{mode:0o700});
    const values=Array.from({length:128},(_,i)=>BigInt(i*2-100));
    function run(needle,start,stride,n,upper,words=values){
      const input=Buffer.alloc(48+words.length*8);
      [BigInt(words.length),needle,BigInt(start),BigInt(stride),BigInt(n),upper?1n:0n].forEach((v,i)=>input.writeBigInt64LE(v,i*8));
      words.forEach((v,i)=>input.writeBigInt64LE(v,48+i*8));
      return spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
    }
    for(const needle of [-safe,-101n,-100n,-1n,0n,1n,154n,155n,safe])for(const upper of [false,true]){
      const result=run(needle,0,1,128,upper);assert.equal(result.status,0);assert.equal(result.stdout.readBigInt64LE(),BigInt(oracle(values,needle,1,upper)));
    }
    assert.equal(run(0n,0,1,128,false,values.slice(1)).status,3);
    const invalid=values.slice();invalid[0]=safe+1n;assert.equal(run(0n,0,1,128,false,invalid).status,3);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("relation ordered membership batches update one compact access and preserve candidate rollback",()=>{
  const model=`relation rows(id:int,bucket:int,v:int) key(id);
    group ends from rows by bucket:int=row.bucket aggregate n=count(),lo=min(row.id),hi=max(row.id);
    action page(bucket:int,lo:int,hi:int,desc:bool,cap:int)
      collect ids from rows(bucket=arg.bucket) as x;
        where true; select x.id; descending arg.desc; lower arg.lo; upper arg.hi; limit arg.cap;
      endcollect;
      return (ids=local.ids);
    end;`;
  const initial={rows:Array.from({length:10001},(_,i)=>({id:i*3-15000,bucket:1,v:i}))};
  const e=createNativeRelations(model,{initial,computation:"machine",resources:false});
  const truth=new Map(initial.rows.map(r=>[BigInt(r.id),r.bucket]));
  const page=(bucket,lo,hi,desc,cap)=>({operation:"page",arguments:{bucket,lo:String(lo),hi:String(hi),desc,cap},limit:0});
  const expected=(bucket,lo,hi,desc,cap)=>[...truth].filter(([id,g])=>g===bucket&&id>lo&&id<hi).map(([id])=>id).sort((a,b)=>a<b?-1:a>b?1:0)[desc?"reverse":"slice"]().slice(0,cap).map(String);
  function check(){
    for(const bucket of [1,2])for(const desc of [false,true]){
      const q=page(bucket,-90000n,90000n,desc,19),r=e.preview(q);
      assert.deepEqual(r.result.ids,expected(bucket,-90000n,90000n,desc,19));
      assert.equal(r.readWork.orderedCollections,1);assert.ok(r.readWork.collectionCandidates<=19);
      const ids=expected(bucket,-(10n**30n),10n**30n,false,20000),end=e.query({relation:"ends",key:{bucket}}).row;
      if(ids.length)assert.deepEqual(end,{bucket:String(bucket),hi:ids.at(-1),lo:ids[0],n:String(ids.length)});
      else assert.equal(end,null);
    }
    assert.equal(e.storageStats().indexes,1);assert.equal(e.storageStats().derivedRows,0);
  }
  check();
  const cold=e.residencyStats().demandIndexes.estimatedBytes;
  assert.ok(cold>40004&&cold<100000,cold);
  const changes=[],next=new Map(truth);
  for(let i=0;i<300;i++){
    const id=BigInt(i*3-15000);
    changes.push({relation:"rows",op:"delete",key:{id:String(id)}});next.delete(id);
    const inserted=id+1n;changes.push({relation:"rows",op:"upsert",row:{id:String(inserted),bucket:i%2+1,v:i}});next.set(inserted,i%2+1);
  }
  changes.push({relation:"rows",op:"upsert",row:{id:"900719925474099300000",bucket:2,v:1}});
  next.set(900719925474099300000n,2);
  const request={expectedRevision:0,changes,limit:0};
  e.preview(request);check();
  assert.throws(()=>e.apply(request,()=>{throw Error("publication refused");}),/publication refused/);check();
  e.apply(request);truth.clear();for(const pair of next)truth.set(...pair);check();
  const wide=e.preview(page(2,safe,10n**30n,true,1));assert.deepEqual(wide.result.ids,["900719925474099300000"]);
  assert.ok(e.residencyStats().demandIndexes.estimatedBytes<150000);
});

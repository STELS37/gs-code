import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {kernelHex} from "../scripts/legacy-archive/generated/native-row-page.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {createNativeRelations} from "../src/native-relations.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";
import {createNativeRowTable,publishNativeRowTables} from "../src/native-row-table.mjs";
import {createStorageMemory,storageSharedSlotKernelModule} from "../src/native-storage-lifetime.mjs";
import {createNativeTupleDirectory} from "../src/native-primary-directory.mjs";

const source=readFileSync(new URL("../src/selfhost/row-page.gs",import.meta.url),"utf8");
function seed(n){return max=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n%max;};}
function reserveOracle(words){
  const next=words.slice();let slot=128;
  for(let i=0;i<128;i++)if(!((next[i>>>5]>>>(i&31))&1)){next[i>>>5]=(next[i>>>5]|(1<<(i&31)))>>>0;slot=i;break;}
  next[4]=slot;return next;
}
test("GS physical occupancy page reproduces and agrees with an independent bit oracle",()=>{
  const p=compileNative(source),target=bootstrapTargets.find(t=>t.source==="selfhost/row-page.gs");
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,5),next=seed(113);
  const fixtures=Array.from({length:128},(_,i)=>{const a=[0xffffffff,0xffffffff,0xffffffff,0xffffffff,0];a[i>>>5]=(a[i>>>5]^(1<<(i&31)))>>>0;return a;});
  fixtures.push([0xffffffff,0xffffffff,0xffffffff,0xffffffff,0],[0,0,0,0,0]);
  for(let i=0;i<1200;i++)fixtures.push(Array.from({length:5},(_,j)=>j===4?0:next(4294967296)));
  // Initialization creates the entire mask from a contiguous live
  // prefix. All 129 possible extents must agree with repeated claims.
  for(let n=0;n<=128;n++){
    words.fill(0xffffffff);
    const expected=[0,0,0,0,0xffffffff];
    for(let slot=0;slot<n;slot++)expected[slot>>>5]=(expected[slot>>>5]|(1<<(slot&31)))>>>0;
    assert.equal(run.row_page_prefix(5,0,BigInt(n)),1);assert.deepEqual([...words],expected);
    if(n%31===0)assert.deepEqual(runNativeProgram(p,"row_page_prefix",{s:Array(5).fill(0xffffffff),n}).map(Number),expected);
  }
  for(const [i,f] of fixtures.entries()){
    words.set(f);const expected=reserveOracle(f);
    assert.equal(run.row_page_reserve(5,0),1);assert.deepEqual([...words],expected);
    if(i<130)assert.deepEqual(runNativeProgram(p,"row_page_reserve",{s:f}).map(Number),expected);
    const slot=next(128),cleared=expected.slice();cleared[slot>>>5]=(cleared[slot>>>5]&~(1<<(slot&31)))>>>0;
    assert.equal(run.row_page_release(5,0,BigInt(slot)),1);assert.deepEqual([...words],cleared);
  }
});
test("same GS row slot allocator runs as a standalone checked ELF",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32",recordExtent:5}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"row_page_reserve",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"row_page_reserve",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-row-page-"));
  try{
    const file=join(dir,"reserve");writeFileSync(file,image,{mode:0o700});
    for(const f of [[0,0,0,0,0],[0xffffffff,0,0,0,0],[0xffffffff,0xffffffff,0xffffffff,0x7fffffff,0],[0xffffffff,0xffffffff,0xffffffff,0xffffffff,0]]){
      const input=Buffer.alloc(28);input.writeBigUInt64LE(5n);f.forEach((v,i)=>input.writeUInt32LE(v,8+i*4));
      const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,20);
      assert.deepEqual(Array.from({length:5},(_,i)=>r.stdout.readUInt32LE(i*4)),reserveOracle(f));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
const model=`
relation items(id:int,category:int,v:int,name:text,on:bool) key(id);
relation categories(id:int,title:text) key(id);
derive active from items where row.on select value:int=row.v;
join labels from items,categories on (left.category,right.id) select value:int=left.v,title:text=right.title;
group totals from items by category:int=row.category aggregate count=count(),sum=sum(row.v),lo=min(row.v),hi=max(row.v);
action change(id:int,category:int,delta:int,name:text,on:bool)
  read item from items(id=arg.id);
  let next=(present.item?item.v:0)+arg.delta;
  set item(category=arg.category,v=local.next,name=arg.name,on=arg.on);
  read total from totals(category=arg.category) after;
  require total.count>0 else "empty";
  return (sum=total.sum,value=local.next);
end;
`;
const row=(id,category=1,v=id,name="x",on=true)=>({id:String(id),category,v:String(v),name,on});
const up=(r)=>({relation:"items",op:"upsert",row:r}),del=id=>({relation:"items",op:"delete",key:{id:String(id)}});
const initial={items:Array.from({length:125},(_,i)=>row(i,i%2+1,i-60,"n"+i,i%3===0)),categories:[{id:1,title:"first"},{id:2,title:"second"}]};
const request=(e,changes)=>({expectedRevision:e.describe().revision,changes,limit:0});
function same(a,b){
  assert.deepEqual(a.exportBase(),b.exportBase());
  for(const name of ["active","labels","totals"])assert.deepEqual(a.query({relation:name,limit:10000}),b.query({relation:name,limit:10000}));
}
test("primary pages promote atomically, preserve insertion order and exact signed/wide values",()=>{
  const a=createNativeRelations(model,{initial,resources:false,computation:"machine"}),b=createNativeRelations(model,{initial,resources:false,residency:{primaryStorage:"objects"}});
  assert.equal(a.primaryStorageStats().relations.items.mode,"objects");
  same(a,b);
  const rows=[up(row(125)),up(row(126)),up(row(127))];
  const before=a.primaryStorageStats(),r=request(a,rows);
  a.preview(r);assert.deepEqual(a.primaryStorageStats(),before);
  assert.throws(()=>a.apply(r,()=>{throw Error("refused");}),/refused/);assert.deepEqual(a.primaryStorageStats(),before);
  a.apply(r);b.apply(request(b,rows));assert.equal(a.primaryStorageStats().relations.items.mode,"packed");
  const next=seed(991),values=[0n,-1n,-2147483648n,2147483647n,2147483648n,-(1n<<63n),(1n<<63n)-1n,1n<<63n,-(1n<<90n),1n<<100n],
    labels=["","e\u0301","é","\ud800","\u0000","東京","😀","__proto__"];
  for(let i=0;i<110;i++){
    const changes=new Map();
    for(let j=0;j<12;j++){
      const id=next(220),v=values[next(values.length)];
      changes.set(id,next(4)===0?del(id):up(row(id,next(2)+1,v,labels[next(labels.length)],next(2)===1)));
    }
    const batch=[...changes.values()],req=request(a,batch),prior=a.exportBase();
    assert.deepEqual(a.preview(req),b.preview(request(b,batch)));
    if(i%11===0){assert.throws(()=>a.apply(req,()=>{throw Error("refused");}),/refused/);assert.deepEqual(a.exportBase(),prior);}
    a.apply(req);b.apply(request(b,batch));
    if(i%10===0)same(a,b);
  }
  same(a,b);const stats=a.primaryStorageStats().relations.items;
  assert.ok(stats.s64Cells>0&&stats.wideCells>0&&stats.copiedPages>0&&stats.slotReleases>0);
  assert.equal(stats.promotions,1);
});
test("page compaction and slot reuse reclaim fragmented resident storage only after commit",()=>{
  const init={items:Array.from({length:2048},(_,i)=>row(i)),categories:initial.categories};
  const a=createNativeRelations(model,{initial:init,resources:false,residency:{primaryStorage:"packed"}});
  const before=a.primaryStorageStats().relations.items;assert.equal(before.pages,16);
  const changes=init.items.filter((_,i)=>i%128!==0).map(r=>del(r.id)),req=request(a,changes);
  assert.throws(()=>a.apply(req,()=>{throw Error("refused");}),/refused/);
  assert.deepEqual(a.primaryStorageStats().relations.items,before);
  a.apply(req);const sparse=a.primaryStorageStats().relations.items;
  assert.equal(sparse.rows,16);assert.equal(sparse.pages,1);assert.equal(sparse.compactions,1);
  assert.deepEqual(a.exportBase().items.map(r=>r.id),Array.from({length:16},(_,i)=>String(i*128)));
  a.apply(request(a,a.exportBase().items.map(r=>del(r.id))));
  assert.equal(a.primaryStorageStats().relations.items.pages,0);
  a.apply(request(a,[up(row(999)),up(row(1000,1,1n<<80n,"wide"))]));
  assert.equal(a.primaryStorageStats().relations.items.pages,1);assert.equal(a.primaryStorageStats().relations.items.wideCells,1);
});
test("object and packed engines share an unchanged journal and recover mixed updates",t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-primary-journal-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,model,{initial,resources:false,residency:{primaryStorage:"packed"},computation:"machine"});
  const b=openNativeRelationsStore(dir,model,{resources:false,residency:{primaryStorage:"objects"}});
  for(let i=0;i<24;i++){
    const store=i%2?a:b;
    const r=store.apply({operation:"change",arguments:{id:200+i,category:i%2+1,delta:String(i%3?i:1n<<75n),name:"n"+i,on:i%2===0},limit:0});
    assert.equal(r.revision,i+1);
  }
  assert.equal(a.describe().headHash,b.describe().headHash);
  assert.deepEqual(a.query({relation:"items",limit:10000}).rows,b.query({relation:"items",limit:10000}).rows);
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,model,{resources:false,residency:{primaryStorage:"packed"}});
  assert.equal(reopened.describe().headHash,a.describe().headHash);
  assert.deepEqual(reopened.query({relation:"totals",limit:100}).rows,a.query({relation:"totals",limit:100}).rows);
  assert.equal(reopened.primaryStorageStats().relations.items.rows,149);
});


test("packed range scans borrow exact contiguous spans and preserve scattered selection order",()=>{
  const fields=[{name:"id",type:"int"},{name:"v",type:"int"},{name:"b",type:"bool"},{name:"label",type:"text"}],
    key=id=>'["'+String(id)+'"]',truth=new Map();
  function entry(id,v=BigInt(id),b=id%3===0,label=id%5?"a":"é"){
    return {row:{id:BigInt(id),v,b,label}};
  }
  for(let i=0;i<1025;i++)truth.set(key(i),entry(i));
  const table=createNativeRowTable(fields,truth,{mode:"packed",expectedRows:truth.size,key:["id"]});
  let batches=0;
  assert.equal(table.scanPacked(fields,undefined,128,chunk=>{
    assert.equal(chunk.spanCount,1);batches++;
    return true;
  }),true);
  assert.equal(batches,9);
  const changes=new Map([[key(5),undefined],[key(17),undefined],[key(78),undefined],
    [key(513),entry(513,1n<<80n,true,"wide")],[key(2000),entry(2000,2147483648n,false,"e\u0301")],
    [key(2001),entry(2001,-9007199254740991n,true,"\ud800")],[key(2002),entry(2002,-(1n<<90n),true,"\u0000")]]);
  const before=[...table].map(([k,e])=>[k,{...e.row}]),prepared=table.prepare(changes);
  assert.deepEqual([...table].map(([k,e])=>[k,{...e.row}]),before);
  prepared();for(const [k,e] of changes)if(e)truth.set(k,e);else truth.delete(k);
  assert.deepEqual([...table.values()].map(e=>({...e.row})),[...truth.values()].map(e=>e.row));
  const all=[...truth.keys()],selected=Array.from({length:613},(_,i)=>all[(i*331)%all.length]);
  for(const keys of [undefined,selected,selected.filter(k=>truth.get(k).row.v>=-9007199254740991n&&truth.get(k).row.v<=9007199254740991n)])
    for(const batchSize of [1,17,127,128]){
      const expected=keys??all,atoms=new Map();let row=0;
      const atom=value=>{if(!atoms.has(value))atoms.set(value,BigInt(atoms.size+1));return atoms.get(value);};
      assert.equal(table.scanPacked(fields,keys,batchSize,chunk=>{
        const arena=new BigInt64Array(batchSize*fields.length),start=row;
        let safe=true;
        for(let i=0;i<chunk.length;i++,row++){
          const exact=truth.get(expected[row]).row;
          for(let j=0;j<fields.length;j++)assert.equal(chunk.valueAt(i,j),exact[fields[j].name]);
          if(exact.v< -9007199254740991n||exact.v>9007199254740991n)safe=false;
        }
        const copied=chunk.copyTo(arena,0,batchSize,atom,9007199254740991n);
        assert.equal(copied,safe);
        if(safe)for(let i=0;i<chunk.length;i++){
          const exact=truth.get(expected[start+i]).row;
          assert.equal(arena[i],exact.id);assert.equal(arena[batchSize+i],exact.v);
          assert.equal(arena[2*batchSize+i],exact.b?1n:0n);
          assert.equal(arena[3*batchSize+i],atom(exact.label));
        }
        return true;
      }),true);
      assert.equal(row,expected.length);
    }
});


test("GS page batch claims equal repeated scalar claims and net bitplane patches",()=>{
  const p=compileNative(source),memory=new WebAssembly.Memory({initial:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,133),next=seed(882);
  for(let trial=0;trial<700;trial++){
    const initial=Array.from({length:5},(_,i)=>i===4?next(129):trial%7===0?0:trial%7===1?0xffffffff:next(4294967296));
    const n=trial%129;
    words.fill(0xabcdef);words.set(initial);
    let expected=initial.slice(),slots=[];
    for(let i=0;i<n;i++){expected=reserveOracle(expected);slots.push(expected[4]);}
    assert.equal(run.row_page_claim_batch(133,0,BigInt(n)),1);
    assert.deepEqual(Array.from(words.subarray(0,5)),expected);
    assert.deepEqual(Array.from(words.subarray(5,5+n)),slots);
    assert.equal(words[5+n]??0xabcdef,0xabcdef);
    if(trial<5){
      const input=Array(133).fill(0xabcdef);input.splice(0,5,...initial);
      assert.deepEqual(Array.from(runNativeProgram(p,"row_page_claim_batch",{s:input,n}),Number),Array.from(words));
    }
    const patch=Array.from({length:12},()=>next(4294967296));
    words.set(patch);
    const bits=patch.slice();for(let i=0;i<4;i++)bits[i]=((bits[i]|bits[4+i])&~bits[8+i])>>>0;
    assert.equal(run.row_page_bits_apply(12,0),1);
    assert.deepEqual(Array.from(words.subarray(0,12)),bits);
  }
});
test("the same GS batch allocator runs in a standalone checked Linux executable",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32",recordExtent:133,entryDomains:{n:[0,128]}}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"row_page_claim_batch",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"row_page_claim_batch",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-row-batch-"));
  try{
    const file=join(dir,"claim");writeFileSync(file,image,{mode:0o700});
    for(const [mask,n] of [[[0,0,0,0],128],[[0xffffffff,0xffffffff,0xffffffff,0xfffffffe],3],[[0xaaaa5555,0,0xffffffff,0xff00ff00],37]]){
      const words=Array(133).fill(0);words.splice(0,4,...mask);
      const input=Buffer.alloc(16+133*4);input.writeBigUInt64LE(133n);input.writeBigUInt64LE(BigInt(n),8);
      words.forEach((v,i)=>input.writeUInt32LE(v,16+4*i));
      const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,133*4);
      const expected=runNativeProgram(p,"row_page_claim_batch",{s:words,n});
      assert.deepEqual(Array.from({length:133},(_,i)=>BigInt(r.stdout.readUInt32LE(4*i))),Array.from(expected,BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("page transactions batch allocations and finalize only net Boolean edits before publication",()=>{
  const fields=[{name:"id",type:"int"},{name:"b",type:"bool"},{name:"q",type:"bool"},{name:"v",type:"int"}],
    key=id=>'["'+id+'"]',entry=(id,b=true,q=false)=>({row:{id:BigInt(id),b,q,v:BigInt(id*3)}});
  const initial=new Map(Array.from({length:257},(_,i)=>[key(i),entry(i)]));
  const a=createNativeRowTable(fields,initial,{mode:"packed",key:["id"]}),b=createNativeRowTable(fields,initial,{mode:"objects",key:["id"]});
  const same=()=>assert.deepEqual([...a.values()].map(x=>x.row),[...b.values()].map(x=>x.row));
  same();
  const before=a.storage(),insertions=new Map(Array.from({length:511},(_,i)=>[key(257+i),entry(257+i,true,true)]));
  const prepared=a.prepare(insertions);assert.deepEqual(a.storage(),before);same();
  prepared();b.prepare(insertions)();same();
  let after=a.storage();
  assert.equal(after.slotClaims-before.slotClaims,511);
  assert.equal(after.claimMachineCalls-before.claimMachineCalls,4);
  assert.ok(after.bitMachineCalls-before.bitMachineCalls<=8);
  // Reusing a deleted slot with exactly its original Boolean values
  // cancels the intermediate clear: no Boolean column is copied.
  const edits=new Map([[key(1),undefined],[key(9000),entry(9000)]]);
  const prior=a.storage(),publish=a.prepare(edits);
  assert.deepEqual(a.storage(),prior);same();
  publish();b.prepare(edits)();same();
  after=a.storage();assert.equal(after.bitMachineCalls-prior.bitMachineCalls,0);
  assert.equal(after.combinedOwnershipCalls-prior.combinedOwnershipCalls,1);
  assert.equal(after.releaseMachineCalls-prior.releaseMachineCalls,1);
  assert.equal(after.claimMachineCalls-prior.claimMachineCalls,1);
  assert.equal(after.bitPatchCells-prior.bitPatchCells,0);
  assert.equal(after.scalarPatchCells-prior.scalarPatchCells,2);
  assert.equal(after.copiedColumns-prior.copiedColumns,2);
  // A whole deleted page needs no candidate cell writes or mask patch.
  const full=createNativeRowTable(fields,new Map(Array.from({length:512},(_,i)=>[key(i),entry(i)])),{mode:"packed",key:["id"]});
  const fullBefore=full.storage();
  full.prepare(new Map(Array.from({length:128},(_,i)=>[key(i),undefined])))();
  const fullAfter=full.storage();
  assert.equal(fullAfter.rows,384);assert.equal(fullAfter.pages,3);
  assert.equal(fullAfter.discardedPageEdits-fullBefore.discardedPageEdits,128);
  assert.equal(fullAfter.copiedColumns,fullBefore.copiedColumns);
  assert.equal(fullAfter.releaseMachineCalls,fullBefore.releaseMachineCalls);
  assert.equal(fullAfter.scalarPatchCells,fullBefore.scalarPatchCells);
  assert.equal(fullAfter.bitMachineCalls,fullBefore.bitMachineCalls);
  const next=seed(1197);
  for(let wave=0;wave<90;wave++){
    const changes=new Map();
    for(let j=0;j<31;j++){
      const id=next(1100);
      changes.set(key(id),next(4)===0?undefined:entry(id,next(2)===1,next(2)===1));
    }
    const stats=a.storage(),prepared=a.prepare(changes);assert.deepEqual(a.storage(),stats);
    if(wave%11===0){same();continue;}
    prepared();b.prepare(changes)();same();
  }
});

test("GS ownership transition validates entire release and claim request before writing",()=>{
  const p=compileNative(source),memory=new WebAssembly.Memory({initial:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,139),rand=seed(4821);
  function oracle(input,n){
    const result=input.slice(),occupied=Array.from({length:128},(_,i)=>!!((input[i>>>5]>>>(i&31))&1)),
      release=Array.from({length:128},(_,i)=>!!((input[5+(i>>>5)]>>>(i&31))&1));
    if(release.some((v,i)=>v&&!occupied[i])){result[9]=2;return result;}
    const remaining=occupied.map((v,i)=>v&&!release[i]),free=remaining.flatMap((v,i)=>v?[]:[i]);
    if(free.length<n){result[9]=3;return result;}
    for(let i=0;i<n;i++){remaining[free[i]]=true;result[11+i]=free[i];result[4]=free[i];}
    result.fill(0,0,4);
    for(let i=0;i<128;i++)if(remaining[i])result[i>>>5]=(result[i>>>5]|(1<<(i&31)))>>>0;
    result[9]=1;result[10]=remaining.filter(Boolean).length;
    return result;
  }
  let refused=0,accepted=0;
  for(let trial=0;trial<2048;trial++){
    const n=trial%129,input=Array(139).fill(0xabcdef);
    for(let w=0;w<4;w++){
      const occupied=trial<129?0:trial<258?0xffffffff:rand(4294967296);
      input[w]=occupied;
      input[5+w]=trial<129||trial%7===0?0:trial<258?0xffffffff:
        trial%5===0?rand(4294967296):(occupied&rand(4294967296))>>>0;
    }
    const expected=oracle(input,n);
    if(expected[9]===1)accepted++;else refused++;
    words.set(input);
    assert.equal(run.row_page_transition(11+n,0,BigInt(n)),1);
    assert.deepEqual(Array.from(words),expected);
    if(trial<4||trial===257||trial%311===0)
      assert.deepEqual(Array.from(runNativeProgram(p,"row_page_transition",{s:input,n}),Number),expected);
  }
  assert.ok(accepted>500&&refused>300);
  // The same memory can hold adjacent candidate frames. Neither a
  // valid transition nor refusal can touch its neighbouring owner.
  words.fill(0);
  const adjacent=new Uint32Array(memory.buffer,139*4,139);adjacent.fill(0x12345678);
  assert.equal(run.row_page_transition(139,0,128n),1);
  assert.deepEqual([...adjacent],Array(139).fill(0x12345678));
  const before=Array.from(words);
  assert.equal(run.row_page_transition(11,0,1n),0);
  assert.deepEqual([...words],before);
});
test("ownership transition is independently verified as a standalone Linux machine program",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32",recordExtent:139,entryDomains:{n:[0,128]}}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"row_page_transition",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"row_page_transition",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-page-ownership-"));
  try{
    const file=join(dir,"transition");writeFileSync(file,image,{mode:0o700});
    for(const [mask,release,n] of [[[0,0,0,0],[0,0,0,0],128],
      [[0xffffffff,0xffffffff,0xffffffff,0xffffffff],[0x80000001,0,0,0],2],
      [[0xffffffff,0xffffffff,0xffffffff,0xffffffff],[0,0,0,0],1],
      [[1,0,0,0],[2,0,0,0],1]]){
      const words=Array(139).fill(0xabcdef);words.splice(0,4,...mask);words.splice(5,4,...release);
      const input=Buffer.alloc(16+139*4);input.writeBigUInt64LE(139n);input.writeBigUInt64LE(BigInt(n),8);
      words.forEach((v,i)=>input.writeUInt32LE(v,16+4*i));
      const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,139*4);
      const expected=runNativeProgram(p,"row_page_transition",{s:words,n});
      assert.deepEqual(Array.from({length:139},(_,i)=>BigInt(r.stdout.readUInt32LE(4*i))),Array.from(expected,BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("prepared primary ownership is single-use and tied to its exact root",()=>{
  const fields=[{name:"id",type:"int"},{name:"v",type:"int"}],
    k=id=>'["'+id+'"]',entry=(id,v=id)=>({row:{id:BigInt(id),v:BigInt(v)}});
  for(const mode of ["packed","objects","auto"]){
    const table=createNativeRowTable(fields,new Map([[k(0),entry(0)]]),{mode,key:["id"]});
    const first=table.prepare(new Map([[k(0),entry(0,10)],[k(1),entry(1)]]));
    const stale=table.prepare(new Map([[k(0),entry(0,20)],[k(2),entry(2)]]));
    first();
    const committed=table.storage(),rows=[...table.values()];
    assert.throws(first,/already consumed/);
    assert.throws(stale,/stale primary page transaction/);
    assert.throws(stale,/already consumed/);
    assert.deepEqual(table.storage(),committed);
    assert.deepEqual([...table.values()],rows);
    assert.deepEqual(rows,[entry(0,10),entry(1)]);
    table.prepare(new Map([[k(1),undefined],[k(3),entry(3)]]))();
    assert.deepEqual([...table.values()],[entry(0,10),entry(3)]);
  }
});
test("borrowed physical page views expire on callback completion, failure and root replacement",()=>{
  const fields=[{name:"id",type:"int"}],k=id=>'["'+id+'"]',entry=id=>({row:{id:BigInt(id)}});
  const table=createNativeRowTable(fields,new Map(Array.from({length:256},(_,i)=>[k(i),entry(i)])),{mode:"packed",key:["id"]});
  let escaped,prior;
  assert.equal(table.scanPacked(fields,undefined,64,view=>{
    if(prior)assert.throws(()=>prior.valueAt(0,0),/expired physical page borrow/);
    assert.equal(view.valueAt(0,0)%64n,0n);
    prior=view;escaped=view;return true;
  }),true);
  assert.throws(()=>escaped.valueAt(0,0),/expired physical page borrow/);
  assert.throws(()=>escaped.copyTo(new BigInt64Array(64),0,64,()=>0n,1000n),/expired physical page borrow/);
  assert.throws(()=>table.scanPacked(fields,undefined,64,view=>{escaped=view;throw Error("abort");}),/abort/);
  assert.throws(()=>escaped.valueAt(0,0),/expired physical page borrow/);
  assert.throws(()=>table.scanPacked(fields,undefined,64,view=>{
    escaped=view;table.prepare(new Map([[k(0),undefined]]))();return true;
  }),/expired physical page borrow/);
  assert.equal(table.has(k(0)),false);
  assert.throws(()=>escaped.valueAt(0,0),/expired physical page borrow/);
  assert.equal(table.scanPacked(fields,undefined,64,view=>view.length>0),true);
});

test("resident GS bitplanes project directly into an independent owned region",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(
    new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,32),rand=seed(94631);
  for(let trial=0;trial<1024;trial++){
    words.set(Array.from({length:32},()=>rand(4294967296)));
    const expected=Array.from(words);
    for(let w=0;w<4;w++)expected[8+w]=((expected[8+w]|expected[16+w])&~expected[20+w])>>>0;
    assert.equal(run.row_page_bits_project(4,32,8,64),1);
    assert.deepEqual(Array.from(words),expected);
  }
  for(let n=0;n<=128;n++){
    words.fill(0xabcdef);
    const expected=Array(32).fill(0xabcdef);expected.fill(0,8,12);
    for(let i=0;i<n;i++)expected[8+(i>>>5)]=(expected[8+(i>>>5)]|(1<<(i&31)))>>>0;
    assert.equal(run.row_page_prefix_owned(4,32,BigInt(n)),1);
    assert.deepEqual(Array.from(words),expected);
  }
});
test("shared physical storage reuses and clears retired extents while preserving stable live views",()=>{
  const memory=createStorageMemory(),a=memory.allocate(Int32Array,128),b=memory.allocate(BigInt64Array,128);
  a.fill(123);b.fill(987654321n);
  const offset=a.byteOffset,buffer=a.buffer;
  assert.equal(a.buffer,b.buffer);
  memory.release(a);
  const next=memory.allocate(Int32Array,128,[77]);
  assert.equal(next.buffer,buffer);assert.equal(next.byteOffset,offset);
  assert.equal(next[0],77);assert.ok(next.subarray(1).every(v=>v===0));
  assert.ok(b.every(v=>v===987654321n));
  assert.throws(()=>memory.release(a),/stale physical view identity/);
  assert.throws(()=>memory.allocate(BigInt64Array,128,[1]),/BigInt/);
  assert.equal(memory.metrics().liveBytes,1536);
  memory.release(next);memory.release(b);
  assert.deepEqual(memory.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
});
test("resident row extents follow root ownership, including stale candidates, abort, promotion and retirement",()=>{
  const fields=[{name:"id",type:"int"},{name:"v",type:"int"},{name:"flag",type:"bool"}],
    k=id=>'["'+id+'"]',entry=(id,v=id,flag=true)=>({row:{id:BigInt(id),v:BigInt(v),flag}});
  const initial=new Map(Array.from({length:260},(_,i)=>[k(i),entry(i)]));
  const table=createNativeRowTable(fields,initial,{mode:"packed",key:["id"]});
  const exact=()=>{const s=table.storage();assert.equal(table.memoryStats().liveBytes,s.packedBytes+s.directoryBytes);};
  exact();
  const before=table.memoryStats();
  const refused=table.prepare(new Map([[k(0),entry(0,2n**40n,false)],[k(259),undefined]]));
  assert.ok(table.memoryStats().liveBytes>before.liveBytes);
  assert.equal(refused.discard(),true);assert.equal(refused.discard(),false);
  assert.deepEqual(table.memoryStats(),before);
  const stale=table.prepare(new Map([[k(0),entry(0,999)]]));
  const iter=table.values(),keys=table.keys(),entries=table.entries(),projected=table.keyEntries(["v"]);
  assert.equal(iter.next().value.row.id,0n);keys.next();entries.next();projected.next();
  table.prepare(new Map([[k(0),entry(0,2n**40n,false)],[k(259),undefined]]))();
  exact();
  for(const reader of [iter,keys,entries,projected])assert.throws(()=>reader.next(),/expired primary page iterator/);
  assert.throws(stale,/stale primary page transaction/);
  assert.equal(table.get(k(0)).row.v,2n**40n);
  table.prepare(new Map([[k(1),entry(1,2n**100n)]]))();exact();
  assert.equal(table.get(k(1)).row.v,2n**100n);
  table.prepare(new Map([...table.keys()].map(key=>[key,undefined])))();
  assert.deepEqual(table.memoryStats(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
  table.prepare(new Map([[k(500),entry(500,42,false)]]))();exact();
  assert.deepEqual(table.get(k(500)),entry(500,42,false));
});
test("relation transaction rollback releases candidate extents across all primary tables",()=>{
  const source=`relation a(id:int,v:int,flag:bool) key(id);
relation b(id:int,v:int,flag:bool) key(id);`;
  const rows=Array.from({length:128},(_,i)=>({id:i,v:i,flag:true}));
  const engine=createNativeRelations(source,{initial:{a:rows,b:rows},residency:{primaryStorage:"packed"},resources:false});
  const before=engine.primaryMemoryStats(),root=engine.exportBase();
  const request={expectedRevision:0,changes:[
    {relation:"a",op:"upsert",row:{id:0,v:"1099511627776",flag:false}},
    {relation:"b",op:"upsert",row:{id:128,v:3,flag:false}}],limit:0};
  assert.throws(()=>engine.apply(request,()=>{assert.ok(engine.primaryMemoryStats().liveBytes>before.liveBytes);throw Error("refused");}),/refused/);
  assert.deepEqual(engine.primaryMemoryStats(),before);assert.deepEqual(engine.exportBase(),root);
  engine.apply(request);
  const stats=engine.primaryStorageStats().total;assert.equal(engine.primaryMemoryStats().liveBytes,stats.packedBytes+stats.directoryBytes);
  assert.ok(engine.primaryMemoryStats().segments>=1);
});

test("the resident GS bitplane projection also runs as checked standalone native code",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32"}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"row_page_bits_project",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"row_page_bits_project",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-resident-bitplane-"));
  try{
    const file=join(dir,"project");writeFileSync(file,image,{mode:0o700});
    for(const [s,patch] of [[[0,0,0,0],[1,2,3,4,0,0,0,0]],[[0xffffffff,0x80000000,7,15],[2,3,4,5,0x80000000,3,2,1]],[[1,2,3,4],[0,0,0,0,0xffffffff,0xffffffff,0xffffffff,0xffffffff]]]){
      const frame=Buffer.alloc(16+(s.length+patch.length)*4);
      frame.writeBigUInt64LE(BigInt(s.length));frame.writeBigUInt64LE(BigInt(patch.length),8);
      [...s,...patch].forEach((v,i)=>frame.writeUInt32LE(v,16+i*4));
      const r=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,16);
      assert.deepEqual(Array.from({length:4},(_,i)=>BigInt(r.stdout.readUInt32LE(4*i))),Array.from(runNativeProgram(p,"row_page_bits_project",{s,patch}),BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("mixed physical span allocation and retirement preserve every surviving extent",()=>{
  const memory=createStorageMemory(),rand=seed(8249),live=[];
  const types=[Uint8Array,Uint32Array,Int32Array,BigInt64Array],counts=[1,4,7,16,31,128,257,1024];
  for(let i=0;i<2500;i++){
    if(live.length&&(i%3===0||live.length>150)){
      const at=rand(live.length),[{view}]=live.splice(at,1);memory.release(view);
    }else{
      const Type=types[rand(types.length)],count=counts[rand(counts.length)],view=memory.allocate(Type,count),v=Type===BigInt64Array?BigInt(i+1):Type===Uint8Array?(i+1)%256:i+1;
      assert.ok(view.every(x=>x===(Type===BigInt64Array?0n:0)));
      for(const {view:prior} of live)if(prior.buffer===view.buffer)
        assert.ok(prior.byteOffset+prior.byteLength<=view.byteOffset||view.byteOffset+view.byteLength<=prior.byteOffset);
      view.fill(v);live.push({view,v});
    }
    if(i%53===0){
      for(const {view,v} of live)assert.ok(view.every(x=>x===v));
      assert.equal(memory.metrics().liveBytes,live.reduce((sum,x)=>sum+x.view.byteLength,0));
    }
  }
  for(const {view,v} of live){assert.ok(view.every(x=>x===v));memory.release(view);}
  assert.deepEqual(memory.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
});


test("compact resident GS transitions match independent slot selection and framed receipts",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(
    new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,160),rand=seed(61874);
  let accepted=0,refused=0;
  for(let trial=0;trial<4096;trial++){
    const n=trial%129,mask=Array.from({length:4},()=>trial<129?0:trial<258?0xffffffff:rand(4294967296)),
      release=mask.map(w=>trial<129?0:trial<258?0xffffffff:trial%7===0?rand(4294967296):(w&rand(4294967296))>>>0);
    words.fill(0xa5a5a5a5);
    words.set(mask,8);words.set(release,20);
    const live=Array.from({length:128},(_,i)=>!!((mask[i>>>5]>>>(i&31))&1));
    const drops=Array.from({length:128},(_,i)=>!!((release[i>>>5]>>>(i&31))&1));
    const free=live.flatMap((v,i)=>v&&!drops[i]?[]:[i]);
    const expected=mask.slice(),claims=[];
    let status;
    if(drops.some((v,i)=>v&&!live[i]))status=129;
    else if(free.length<n)status=130;
    else{
      status=128-free.length+n;
      for(let i=0;i<128;i++)if(drops[i])expected[i>>>5]=(expected[i>>>5]&~(1<<(i&31)))>>>0;
      for(const i of free.slice(0,n)){claims.push(i);expected[i>>>5]=(expected[i>>>5]|(1<<(i&31)))>>>0;}
    }
    const before=Array.from(words);
    assert.equal(run["row_page_transition_resident$word"](5,32,4,80,n),1);
    const after=before.slice();after.splice(8,5,...expected,status);
    assert.deepEqual(Array.from(words),after);
    if(status<=128){
      accepted++;
      const decoded=[];
      for(let w=0;w<4;w++){
        const bits=(words[8+w]&~(mask[w]&~release[w]))>>>0;
        for(let i=0;i<32;i++)if((bits>>>i)&1)decoded.push(w*32+i);
      }
      assert.deepEqual(decoded,claims);
    }else refused++;
  }
  assert.ok(accepted>500&&refused>300);
  for(let n=0;n<=128;n++){
    words.fill(0xffffffff);
    assert.equal(run["row_page_prefix_counted$word"](5,32,n),1);
    assert.equal(words[12],n);
    for(let i=0;i<128;i++)assert.equal((words[8+(i>>>5)]>>>(i&31))&1,Number(i<n));
  }
});

test("GS span occupancy owns population, full refusal, exact reuse and duplicate release",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(
    new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,32),base=32;
  for(let n=1;n<=128;n++){
    words.fill(0x5a5a5a5a);
    assert.equal(run["row_span_init$word"](8,base,n),1);
    const header=words.subarray(8,16),used=new Set();
    function verify(){
      for(let i=0;i<128;i++)assert.equal((header[i>>>5]>>>(i&31))&1,Number(i>=n||used.has(i)));
      assert.equal(header[5],used.size);assert.equal(header[6],n);
      assert.ok(words.subarray(0,8).every(v=>v===0x5a5a5a5a));
      assert.ok(words.subarray(16).every(v=>v===0x5a5a5a5a));
    }
    verify();
    for(let i=0;i<n;i++){
      assert.equal(run["row_span_take$word"](8,base),1);
      assert.equal(header[7],1);assert.equal(header[4],i);used.add(i);verify();
    }
    const full=Array.from(header);
    assert.equal(run["row_span_take$word"](8,base),1);
    assert.deepEqual(Array.from(header),[...full.slice(0,7),2]);
    for(let i=0;i<n;i+=2){
      assert.equal(run["row_span_release$word"](8,base,i),1);
      assert.equal(header[7],1);used.delete(i);verify();
      const prior=Array.from(header);
      assert.equal(run["row_span_release$word"](8,base,i),1);
      assert.deepEqual(Array.from(header),[...prior.slice(0,7),3]);
    }
    for(let i=0;i<n;i+=2){
      assert.equal(run["row_span_take$word"](8,base),1);
      assert.equal(header[7],1);assert.equal(header[4],i);used.add(i);verify();
    }
    for(let i=n-1;i>=0;i--){
      assert.equal(run["row_span_release$word"](8,base,i),1);
      assert.equal(header[7],1);used.delete(i);verify();
    }
  }
});

test("resident page transitions and span primitives execute as verified standalone Linux machine code",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),dir=mkdtempSync(join(tmpdir(),"gs-resident-slot-"));
  try{
    for(const [name,regions,scalars,options] of [
      ["row_page_transition_resident",[[0xffffffff,0xffffffff,0xffffffff,0xffffffff,128],[0x80000001,0,0,0]],[2],{kind:"u32",entryDomains:{n:[0,128]}}],
      ["row_span_init",[Array(8).fill(0xabcdef)],[33],{kind:"u32",entryDomains:{n:[1,128]}}],
      ["row_span_take",[[0xfffffffe,0xffffffff,0xffffffff,0xffffffff,128,0,1,1]],[],{kind:"u32"}],
      ["row_span_release",[[0xffffffff,0xffffffff,0xffffffff,0xffffffff,0,1,1,1]],[0],{kind:"u32",entryDomains:{slot:[0,127]}}]
    ]){
      const opts={isolate:true,regionOptions:options},built=compileNativeLinuxExecutable(p,name,opts);
      assert.deepEqual(verifyNativeLinuxExecutable(p,name,built.image,opts),built.manifest);
      const file=join(dir,name);writeFileSync(file,built.image,{mode:0o700});
      const header=Buffer.alloc(8*(regions.length+scalars.length));
      [...regions.map(r=>r.length),...scalars].forEach((v,i)=>header.writeBigUInt64LE(BigInt(v),8*i));
      const payload=Buffer.alloc(regions.reduce((a,r)=>a+r.length*4,0));let off=0;
      for(const region of regions)for(const word of region){payload.writeUInt32LE(word,off);off+=4;}
      const r=spawnSync(file,[],{input:Buffer.concat([header,payload]),env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,regions[0].length*4);
      const args={s:regions[0]};
      if(regions.length>1)args.release=regions[1];
      if(scalars.length)args[name==="row_span_release"?"slot":"n"]=scalars[0];
      assert.deepEqual(Array.from({length:regions[0].length},(_,i)=>BigInt(r.stdout.readUInt32LE(i*4))),Array.from(runNativeProgram(p,name,args),BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});


test("GS selects the tightest admitting physical segment with exact unsigned capacity and stable ties",()=>{
  const p=compileNative(source),memory=new WebAssembly.Memory({initial:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const limits=new Uint32Array(memory.buffer,32,256),rand=seed(87041);
  for(let trial=0;trial<4096;trial++){
    const n=trial%257,need=trial%5===0?4294967295:1+rand(4294967295);
    for(let i=0;i<limits.length;i++)limits[i]=trial%7===0?need:rand(4294967296);
    let expected=n;
    for(let i=0;i<n;i++)if(limits[i]>=need&&(expected===n||limits[i]<limits[expected]))expected=i;
    const before=limits.slice();
    assert.equal(run["storage_segment_choose$word"](256,32,n,need),expected);
    assert.deepEqual(limits,before);
    if(trial%193===0)assert.equal(Number(runNativeProgram(p,"storage_segment_choose",{limits:[...limits],count:n,need})),expected);
  }
  const options={isolate:true,regionOptions:{kind:"u32",entryDomains:{count:[0,256],need:[1,4294967295]}}},
    built=compileNativeLinuxExecutable(p,"storage_segment_choose",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"storage_segment_choose",built.image,options),built.manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-segment-select-"));
  try{
    const file=join(dir,"select");writeFileSync(file,built.image,{mode:0o700});
    for(const [values,need,expected] of [[[4294967280,2000,3000,2000],1999,1],[[0,0,1,2],3,4],[[4294967295,4294967295,0,0],4294967295,0]]){
      const frame=Buffer.alloc(24+values.length*4);frame.writeBigUInt64LE(BigInt(values.length));
      frame.writeBigUInt64LE(BigInt(values.length),8);frame.writeBigUInt64LE(BigInt(need),16);
      values.forEach((v,i)=>frame.writeUInt32LE(v,24+i*4));
      const result=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(result.status,0,result.stderr.toString());assert.equal(result.stdout.length,8);
      assert.equal(Number(result.stdout.readBigInt64LE()),expected);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("physical arena retires all size classes and reuses a fitting segment after fragmentation",()=>{
  const m=createStorageMemory(),a=m.allocate(Uint8Array,60000),b=m.allocate(Uint8Array,50000),c=m.allocate(Uint8Array,100000);
  a.fill(11);b.fill(22);c.fill(33);
  assert.ok(m.metrics().segments>=2);
  m.release(b);
  const before=m.metrics(),next=m.allocate(Uint8Array,49000);
  assert.equal(m.metrics().segments,before.segments);
  assert.ok(next.every(v=>v===0));assert.ok(a.every(v=>v===11));assert.ok(c.every(v=>v===33));
  for(let i=1;i<=500;i++){
    const v=m.allocate(Uint8Array,8*i+1);v.fill(123);m.release(v);
  }
  assert.equal(m.placementMetrics().sizeClasses,3);
  for(const v of [a,c,next])m.release(v);
  assert.deepEqual(m.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
  assert.equal(m.placementMetrics().sizeClasses,0);assert.equal(m.placementMetrics().spans,0);
});

test("a multi-table publication admits every root before durability, installs once, and retires together",()=>{
  const fields=[{name:"id",type:"int"},{name:"v",type:"int"}],k=id=>'["'+id+'"]',entry=(id,v=id)=>({row:{id:BigInt(id),v:BigInt(v)}}),
    memory=createStorageMemory(),a=createNativeRowTable(fields,[[k(1),entry(1)]],{mode:"packed",key:["id"],memory}),
    b=createNativeRowTable(fields,[[k(2),entry(2)]],{mode:"objects",key:["id"],memory});
  const prior=memory.metrics(),change=new Map([[k(2),entry(2,20)]]),p=a.prepare(new Map([[k(1),entry(1,10)]])),q=b.prepare(change);
  change.set(k(2),entry(2,999));
  assert.throws(()=>publishNativeRowTables([p,q],()=>{
    assert.equal(a.get(k(1)).row.v,1n);assert.equal(b.get(k(2)).row.v,2n);
    assert.throws(()=>a.prepare(new Map()),/reentrant/);assert.throws(p,/reentrant/);assert.throws(()=>q.discard(),/reentrant/);
    throw Error("durable refusal");
  }),/durable refusal/);
  assert.deepEqual(memory.metrics(),prior);assert.equal(a.get(k(1)).row.v,1n);assert.equal(b.get(k(2)).row.v,2n);
  assert.throws(p,/consumed/);assert.throws(q,/consumed/);
  const next=a.prepare(new Map([[k(1),entry(1,11)]])),stale=b.prepare(new Map([[k(2),entry(2,21)]]));
  b.prepare(new Map([[k(2),entry(2,22)]]))();
  let durable=0;
  assert.throws(()=>publishNativeRowTables([next,stale],()=>durable++),/stale/);
  assert.equal(durable,0);assert.equal(a.get(k(1)).row.v,1n);
  const other=a.prepare(new Map([[k(1),entry(1,12)]]));
  assert.throws(()=>publishNativeRowTables([next,other],()=>durable++),/duplicate/);
  assert.equal(durable,0);other.discard();
  const changes=new Map([[k(2),entry(2,23)]]),nextB=b.prepare(changes);
  publishNativeRowTables([next,nextB],()=>{durable++;changes.clear();});
  assert.equal(durable,1);assert.equal(a.get(k(1)).row.v,11n);assert.equal(b.get(k(2)).row.v,23n);
  assert.equal(memory.metrics().liveBytes,a.storage().packedBytes+a.storage().directoryBytes);
});


test("resident directory extents are exactly owned across sparse promotion, demotion, abort and retirement",()=>{
  const fields=[{name:"id",type:"int"},{name:"v",type:"int"}],k=id=>'["'+id+'"]',entry=id=>({row:{id:BigInt(id),v:BigInt(id)*2n}});
  const table=createNativeRowTable(fields,[],{mode:"packed",key:["id"]}),oracle=new Map();
  const exact=()=>{
    const s=table.storage(),m=table.memoryStats();
    assert.equal(m.liveBytes,s.packedBytes+s.directoryBytes);
    assert.deepEqual([...table],Array.from(oracle));
    return s;
  };
  function commit(changes){
    const before=table.memoryStats(),prior=[...table],candidate=table.prepare(changes);
    assert.deepEqual([...table],prior);candidate.discard();assert.deepEqual(table.memoryStats().liveBytes,before.liveBytes);
    table.prepare(changes)();
    for(const [key,row] of changes)if(row)oracle.set(key,row);else oracle.delete(key);
    return exact();
  }
  let s=commit(new Map(Array.from({length:12},(_,i)=>[k(i),entry(i)])));
  assert.equal(s.directorySparseKeys,12);assert.equal(s.directoryDensePages,0);assert.ok(s.directoryBytes>24);
  assert.ok(s.orderRootBytes>0&&s.orderRunBufferBytes>0);
  s=commit(new Map(Array.from({length:40},(_,i)=>[k(i+12),entry(i+12)])));
  assert.equal(s.directoryDensePages,1);assert.ok(s.machineBlockPatches>0);
  s=commit(new Map(Array.from({length:42},(_,i)=>[k(i),undefined])));
  assert.equal(s.directorySparseKeys,10);assert.equal(s.directoryDensePages,0);
  commit(new Map([...oracle.keys()].map(key=>[key,undefined])));
  assert.deepEqual(table.memoryStats(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
});

test("tuple directory resident leaves share unchanged allocations and retire all split and merged paths",()=>{
  const fields=[{name:"a",type:"int"},{name:"b",type:"text"},{name:"v",type:"int"}],
    key=i=>JSON.stringify([String(i%71),"k"+i]),entry=(i,v=i)=>({row:{a:BigInt(i%71),b:"k"+i,v:BigInt(v)}});
  const rows=new Map(Array.from({length:2048},(_,i)=>[key(i),entry(i)])),
    table=createNativeRowTable(fields,rows,{mode:"packed",key:["a","b"]}),oracle=new Map(rows);
  function exact(){
    const s=table.storage();assert.equal(table.memoryStats().liveBytes,s.packedBytes+s.directoryBytes);
    assert.equal(table.size,oracle.size);assert.deepEqual([...table],Array.from(oracle));
    return s;
  }
  function apply(changes){
    const prior=table.memoryStats(),before=table.storage(),refused=table.prepare(changes);
    refused.discard();
    assert.equal(table.memoryStats().liveBytes,prior.liveBytes);
    assert.deepEqual(table.storage(),before);
    table.prepare(changes)();
    for(const [k,v] of changes){if(v)oracle.set(k,v);else oracle.delete(k);}
    return exact();
  }
  const initial=exact();assert.ok(initial.directoryTupleBuckets>8&&initial.orderRootBytes>0);
  const stale=table.prepare(new Map([[key(0),entry(0,-1)]]));
  const changed=new Map([[key(1),undefined],[key(3000),entry(3000)]]);
  table.prepare(changed)();oracle.delete(key(1));oracle.set(key(3000),entry(3000));assert.throws(stale,/stale/);exact();
  const rand=seed(91273);
  for(let t=0;t<30;t++){
    const edits=new Map();
    for(let i=0;i<24;i++){const id=rand(3500);edits.set(key(id),rand(3)?entry(id,t):undefined);}
    apply(edits);
  }
  const sparse=new Map([...oracle.keys()].filter((_,i)=>i%128!==0).map(k=>[k,undefined]));
  const compacted=apply(sparse);assert.ok(compacted.pages<initial.pages);assert.ok(compacted.directoryTupleBuckets<initial.directoryTupleBuckets);
  apply(new Map([...oracle.keys()].map(k=>[k,undefined])));
  assert.deepEqual(table.memoryStats(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
});

test("GS root catalog admits a complete ordered batch before changing any generation or bank",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer,0,1024),next=seed(371291);
  const roots=64,length=4+4*roots,patchAt=512;
  words.fill(0);
  for(let i=0;i<roots;i++){
    assert.equal(run["row_root_register$word"](4+4*(i+1),0),1);
    assert.equal(words[0],i+1);assert.deepEqual(Array.from(words.slice(4+4*i,8+4*i)),[0,0,1,0]);
  }
  const prior=Array.from(words);
  assert.equal(run["row_root_register$word"](length,0),1);
  prior[1]=2;assert.deepEqual(Array.from(words),prior);
  let accepted=0,refused=0;
  for(let trial=0;trial<4096;trial++){
    words.fill(0xa5a5a5a5);words[0]=roots;
    const n=trial%65,coordinates=Array.from({length:roots},(_,i)=>i);
    for(let i=roots-1;i>0;i--){const j=next(i+1);[coordinates[i],coordinates[j]]=[coordinates[j],coordinates[i]];}
    const slots=coordinates.slice(0,n).sort((a,b)=>a-b);
    for(let i=0;i<roots;i++){
      const at=4+4*i;
      words[at]=trial%11===0?4294967295:next(4294967296);
      words[at+1]=trial%29===0?4294967295:next(4294967296);
      words[at+2]=1+next(2);
    }
    for(let i=0;i<n;i++){
      const slot=slots[i],at=4+4*slot,patch=patchAt+5*i;
      words.set([slot,words[at],words[at+1],words[at+2],1+next(2)],patch);
    }
    if(n){
      const at=patchAt+5*(n-1);
      if(trial%7===0)words[at+1]^=1;
      if(trial%13===0)words[at+4]=3;
      if(trial%17===0)words[at]=4294967295;
      if(trial%19===0&&n>1)words[at]=words[at-5];
      if(trial%23===0)words[at+3]=3;
    }
    if(trial%31===0)words[0]=4294967295;
    const before=Array.from(words),expected=before.slice();
    let valid=4+4*before[0]<=length,previous=-1;
    for(let i=0;i<n;i++){
      const [slot,lo,hi,bank,target]=before.slice(patchAt+5*i,patchAt+5*i+5),at=4+4*slot;
      valid=valid&&slot<roots&&slot>previous&&(bank===1||bank===2)&&(target===1||target===2)
        &&before[at]===lo&&before[at+1]===hi&&before[at+2]===bank&&!(lo===4294967295&&hi===4294967295);
      previous=slot;
      if(valid){expected[at]=(lo+1)>>>0;expected[at+1]=(hi+(lo===4294967295?1:0))>>>0;expected[at+2]=target;}
    }
    const patchLength=Math.max(4,5*n);
    assert.equal(run["row_root_ready$word"](length,0,patchLength,patchAt*4,n),Number(valid));
    assert.deepEqual(Array.from(words),before);
    assert.equal(run["row_root_publish$word"](length,0,patchLength,patchAt*4,n),1);
    const receipt=valid?expected:before;
    receipt[1]=valid?1:2;
    assert.deepEqual(Array.from(words),receipt);
    if(valid)accepted++;else refused++;
  }
  assert.ok(accepted>1000&&refused>1000);
});

test("the GS grouped root transition executes as verified standalone Linux code",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32",entryDomains:{batchCount:[0,64]}}},
    built=compileNativeLinuxExecutable(p,"row_root_publish",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"row_root_publish",built.image,options),built.manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-root-catalog-"));
  try{
    const file=join(dir,"publish");writeFileSync(file,built.image,{mode:0o700});
    const s=[3,0,0,0,4294967295,41,1,0,99,5,2,0,1,0,1,0];
    for(const patch of [[0,4294967295,41,1,2,2,1,0,1,1],[0,4294967295,41,1,2,2,2,0,1,1],[1,99,5,2,1,1,99,5,2,2]]){
      const batchCount=patch.length/5,frame=Buffer.alloc(24+4*(s.length+patch.length));
      [s.length,patch.length,batchCount].forEach((v,i)=>frame.writeBigUInt64LE(BigInt(v),8*i));
      [...s,...patch].forEach((v,i)=>frame.writeUInt32LE(v,24+i*4));
      const result=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(result.status,0,result.stderr.toString());assert.equal(result.stdout.length,s.length*4);
      assert.deepEqual(Array.from({length:s.length},(_,i)=>BigInt(result.stdout.readUInt32LE(i*4))),
        Array.from(runNativeProgram(p,"row_root_publish",{s,p:patch,batchCount}),BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("one resident catalog publishes promotion and compaction banks together without advancing unaffected tables",()=>{
  const memory=createStorageMemory(),fields=[{name:"id",type:"int"},{name:"v",type:"int"}],
    k=id=>'["'+id+'"]',entry=(id,v=id)=>({row:{id:BigInt(id),v:BigInt(v)}}),
    a=createNativeRowTable(fields,Array.from({length:127},(_,i)=>[k(i),entry(i)]),{mode:"auto",key:["id"],memory}),
    b=createNativeRowTable(fields,Array.from({length:2048},(_,i)=>[k(i),entry(i)]),{mode:"packed",key:["id"],memory}),
    c=createNativeRowTable(fields,[[k(1),entry(1)],[k(2),entry(2)]],{mode:"objects",key:["id"],memory});
  const initial=[a,b,c].map(t=>t.rootVersion()),live=memory.metrics().liveBytes;
  assert.deepEqual(initial,[0,1,2].map(coordinate=>({coordinate,generation:"0",bank:1})));
  assert.equal(a.rootCatalogStats().tables,3);
  const promotion=new Map([[k(127),entry(127)]]),compaction=new Map(Array.from({length:2048},(_,i)=>i).filter(i=>i%128).map(i=>[k(i),undefined]));
  const readers=[a.values(),b.values(),c.values()];for(const reader of readers)reader.next();
  assert.throws(()=>publishNativeRowTables([b.prepare(compaction),a.prepare(promotion)],()=>{
    assert.deepEqual([a,b,c].map(t=>t.rootVersion()),initial);
    assert.equal(a.packed,false);assert.equal(b.size,2048);
    assert.throws(()=>c.prepare(new Map([[k(1),entry(1,10)]]))(),/reentrant root catalog/);
    throw Error("refused root batch");
  }),/refused root batch/);
  assert.equal(memory.metrics().liveBytes,live);
  assert.deepEqual([a,b,c].map(t=>t.rootVersion()),initial);
  assert.equal(readers[0].next().done,false);assert.equal(readers[1].next().done,false);
  publishNativeRowTables([b.prepare(compaction),a.prepare(promotion)]);
  assert.equal(a.packed,true);assert.equal(a.size,128);assert.equal(b.size,16);assert.ok(b.storage().compactions>0);
  assert.deepEqual([a,b,c].map(t=>t.rootVersion()),[
    {coordinate:0,generation:"1",bank:2},{coordinate:1,generation:"1",bank:2},initial[2]]);
  assert.throws(()=>readers[0].next(),/expired/);assert.throws(()=>readers[1].next(),/expired/);
  assert.equal(readers[2].next().value.row.id,2n);
  a.prepare(new Map([[k(0),entry(0,77)]]))();
  assert.deepEqual(a.rootVersion(),{coordinate:0,generation:"2",bank:2});
  for(const table of [a,b,c])table.prepare(new Map([...table.keys()].map(key=>[key,undefined])))();
  assert.equal(memory.metrics().liveBytes,0);
});

test("catalog growth keeps old coordinates and prepared generations valid across large grouped commits",()=>{
  const memory=createStorageMemory(),fields=[{name:"id",type:"int"}],k='["1"]',
    tables=Array.from({length:1850},(_,i)=>createNativeRowTable(fields,i===0?[[k,{row:{id:1n}}]]:[],
      {mode:"objects",key:["id"],memory}));
  const first=tables[0],before=first.rootVersion(),prepared=first.prepare(new Map([[k,undefined]]));
  assert.equal(first.rootCatalogStats().reservedBytes,65536);
  publishNativeRowTables(tables.slice(1).reverse().map(table=>table.prepare(new Map())));
  assert.deepEqual(first.rootVersion(),before);
  assert.equal(first.get(k).row.id,1n);
  assert.equal(first.rootCatalogStats().reservedBytes,131072);
  assert.equal(first.rootCatalogStats().catalogBytes,16*(tables.length+1));
  for(let i=1;i<tables.length;i++)assert.deepEqual(tables[i].rootVersion(),{coordinate:i,generation:"1",bank:1});
  prepared();assert.equal(first.size,0);assert.equal(first.rootVersion().generation,"1");
});

test("GS physical coordinate blocks match independent membership, availability and address edits",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer,0,512),rand=seed(981123),base=16,patchAt=128;
  for(let trial=0;trial<4096;trial++){
    const slots=1+trial%32,n=trial%33,length=2+slots*2;
    words.fill(0xa5a5a5a5);words.fill(0,base,base+length);
    const entries=Array.from({length:slots},(_,i)=>rand(3)===0?undefined:[1+rand(4294967295),rand(4294967296),Boolean(rand(2))]);
    function project(entries){
      let present=0,partial=0;const pairs=[];
      for(let i=0;i<entries.length;i++){
        const entry=entries[i];
        if(entry){present=(present|(1<<i))>>>0;if(entry[2])partial=(partial|(1<<i))>>>0;}
        pairs.push(entry?.[0]??0,entry?.[1]??0);
      }
      return [present,partial,...pairs];
    }
    words.set(project(entries),base);
    for(let i=0;i<n;i++){
      const slot=rand(36),segment=trial%3===0?0:1+rand(4294967295),offset=rand(4294967296),partial=rand(2);
      words.set([slot,segment,offset,partial],patchAt+4*i);
      if(slot<slots)entries[slot]=segment?[segment,offset,!!partial]:undefined;
    }
    const expected=Array.from(words);expected.splice(base,length,...project(entries));
    assert.equal(run["row_catalog_patch$word"](length,base*4,Math.max(4,4*n),patchAt*4,n),1);
    assert.deepEqual(Array.from(words),expected);
  }
});

test("physical coordinate projection executes as verified standalone Linux code",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32",entryDomains:{pageCount:[0,32]}}},
    built=compileNativeLinuxExecutable(p,"row_catalog_patch",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"row_catalog_patch",built.image,options),built.manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-physical-coordinate-"));
  try{
    const file=join(dir,"patch");writeFileSync(file,built.image,{mode:0o700});
    for(const patch of [[0,2,120,1,31,3,0xfffffff8,0],[1,0,99,1,0,4,128,0,31,0,0,0],[32,9,16,1,7,0xffffffff,64,1]]){
      const s=Array(66).fill(0);s[0]=2;s[1]=2;s[4]=5;s[5]=88;
      const pageCount=patch.length/4,frame=Buffer.alloc(24+4*(s.length+patch.length));
      [s.length,patch.length,pageCount].forEach((v,i)=>frame.writeBigUInt64LE(BigInt(v),8*i));
      [...s,...patch].forEach((v,i)=>frame.writeUInt32LE(v,24+i*4));
      const r=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,4*s.length);
      assert.deepEqual(Array.from({length:s.length},(_,i)=>BigInt(r.stdout.readUInt32LE(i*4))),
        Array.from(runNativeProgram(p,"row_catalog_patch",{s,patch,pageCount}),BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("shared linear-memory domains resolve physical coordinates without a binding registry",()=>{
  const m=createStorageMemory(),a=m.allocate(Uint8Array,60000),b=m.allocate(Uint8Array,100000),c=m.allocate(Uint32Array,5);
  a[0]=11;b[0]=22;c[0]=33;
  const pa=m.coordinate(a),pb=m.coordinate(b),pc=m.coordinate(c);
  assert.equal(pa[0],pb[0]);assert.equal(pb[0],pc[0]);
  assert.notEqual(pa[1],pb[1]);assert.notEqual(pb[1],pc[1]);
  assert.equal(m.resolve(...pa,Uint8Array,60000)[0],11);
  assert.equal(m.resolve(...pb,Uint8Array,100000)[0],22);
  assert.equal(m.resolve(...pc,Uint32Array,5)[0],33);
  assert.throws(()=>m.resolve(pb[0],pb[1]+1,Uint8Array,8),/invalid physical extent coordinate|absent physical extent coordinate/);
  assert.throws(()=>m.resolve(pb[0]+4294967296,pb[1],Uint8Array,8),/unknown physical memory domain/);
  m.release(a);assert.throws(()=>m.resolve(...pa,Uint8Array,60000),/absent physical (?:span|extent) coordinate/);
  assert.deepEqual(m.coordinate(b),pb);assert.equal(m.resolve(...pb,Uint8Array,100000)[0],22);
  const next=m.allocate(Uint32Array,5),pn=m.coordinate(next);
  assert.equal(next.every(v=>v===0),true);assert.equal(pn[0],pb[0]);
  assert.equal(m.resolve(...pn,Uint32Array,5).every(v=>v===0),true);
  m.release(c);m.release(b);m.release(next);
  assert.equal(m.placementMetrics().coordinateRegistryEntries,0);
  assert.equal(m.placementMetrics().domains,0);assert.equal(m.metrics().segments,0);
});

test("resident page groups and radix children share coordinate ownership across multi-block edits",()=>{
  const fields=[{name:"a",type:"int"},{name:"b",type:"text"},{name:"v",type:"int"}],
    key=i=>JSON.stringify([String(i%811),"k"+i]),entry=(i,v=i)=>({row:{a:BigInt(i%811),b:"k"+i,v:BigInt(v)}}),
    rows=new Map(Array.from({length:9000},(_,i)=>[key(i),entry(i)])),memory=createStorageMemory(),
    table=createNativeRowTable(fields,rows,{mode:"packed",key:["a","b"],memory}),oracle=new Map(rows);
  function exact(){
    const s=table.storage();assert.equal(memory.metrics().liveBytes,s.packedBytes+s.directoryBytes);
    assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
    assert.deepEqual([...table],Array.from(oracle));return s;
  }
  function apply(changes){
    const before=memory.metrics(),s=table.storage(),candidate=table.prepare(changes);
    assert.deepEqual(table.storage(),s);candidate.discard();
    assert.equal(memory.metrics().liveBytes,before.liveBytes);
    assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
    table.prepare(changes)();
    for(const [k,row] of changes)if(row)oracle.set(k,row);else oracle.delete(k);
    return exact();
  }
  const initial=exact();assert.equal(initial.pageCatalogBlocks,3);assert.ok(initial.directoryBranchBytes>0);
  const replacements=new Map();
  for(let i=0;i<600;i++)replacements.set(key(i*13),undefined);
  for(let i=9000;i<9600;i++)replacements.set(key(i),entry(i));
  apply(replacements);
  const trailing=new Map([...oracle.keys()].filter((_,i)=>i>=6000).map(k=>[k,undefined]));
  const shortened=apply(trailing);assert.ok(shortened.pageCatalogBytes<=initial.pageCatalogBytes);
  const scalar=new Map([...oracle.keys()].slice(0,100).map(k=>[k,{row:{...oracle.get(k).row,v:999n}}]));
  const prior=table.storage();apply(scalar);
  assert.equal(table.storage().pageCatalogBytes,prior.pageCatalogBytes);
  apply(new Map([...oracle.keys()].map(k=>[k,undefined])));
  assert.deepEqual(memory.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
  assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
});

test("self-describing GS radix nodes admit exact child coordinates and fingerprint lower bounds",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer,0,4096),base=16,next=seed(416802);
  for(let trial=0;trial<4096;trial++){
    const count=trial%513,tag=1+trial%2,length=4+count*(tag+1),start=4+count*tag;
    words.fill(0xa5a5a5a5);words.fill(0,base,base+length);
    const hashes=Array.from({length:count},()=>trial%7===0?12345:next(4294967296)).sort((a,b)=>a-b);
    words.set(hashes,base+start);
    assert.equal(run["row_radix_header$word"](length,base*4,tag,count,0),1);
    assert.deepEqual(Array.from(words.slice(base,base+4)),[tag,count,0,length]);
    const before=words.slice(),h=trial%3===0&&count?hashes[trial%count]:next(4294967296),
      expected=hashes.findIndex(x=>x>=h);
    assert.equal(Number(run["row_radix_bound$word"](length,base*4,h)),expected<0?count:expected);
    assert.deepEqual(words,before);
    const bits=1+trial%4,depth=trial%(33-bits),fanout=1<<bits,slots=1+trial%fanout,branchLength=6+2*slots;
    words.fill(0,base,base+branchLength);
    const low=next(4294967296),high=next(2097152);
    assert.equal(run["row_radix_header$word"](branchLength,base*4,4+bits,low,high),1);
    assert.deepEqual(Array.from(words.slice(base,base+4)),[4+bits,low,high,branchLength]);
    for(let i=0;i<slots;i++)if(next(3))words.set([1+next(4294967295),next(4294967296)],base+6+2*i);
    const digit=(h>>>(32-depth-bits))&(fanout-1),at=6+2*digit;
    assert.equal(Number(run["row_radix_child$word"](branchLength,base*4,h,depth)),digit<slots&&words[base+at]?at:0);
  }
});

test("GS column descriptors validate all entries before patching an owned header",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer,0,1024),base=8,patchAt=512,next=seed(8265);
  for(let trial=0;trial<2048;trial++){
    const columns=1+trial%129,first=next(columns),count=1+next(columns-first),length=5+3*columns;
    words.fill(0xa5a5a5a5);
    for(let i=0;i<count;i++){
      const tag=1+next(6);
      words.set([tag,1+next(4294967295),8*next(536870912)],patchAt+3*i);
    }
    if(trial%3===0)words[patchAt+3*(count-1)]=7;
    if(trial%7===0)words[patchAt+3*(count-1)+2]|=1;
    const before=words.slice(),expected=before.slice();
    let valid=true;
    for(let i=0;i<count;i++){
      const [tag,segment,offset]=before.slice(patchAt+3*i,patchAt+3*i+3);
      valid=valid&&tag>=1&&tag<=6&&segment!==0&&!(offset&7);
    }
    if(valid)expected.set(before.subarray(patchAt,patchAt+3*count),base+5+3*first);
    assert.equal(run["row_page_columns_patch$word"](length,base*4,Math.max(4,3*count),patchAt*4,first,count),Number(valid));
    assert.deepEqual(words,expected);
    assert.equal(Number(run["row_page_column_at$word"](length,base*4,columns-1)),5+3*(columns-1));
    assert.equal(Number(run["row_page_column_at$word"](length,base*4,columns)),0);
  }
});

test("radix and column descriptors execute as independently verified Linux machine code",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),dir=mkdtempSync(join(tmpdir(),"gs-resident-descriptors-"));
  try{
    const cases=[
      {name:"row_radix_bound",regions:[[1,4,0,12,1,2,3,4,10,20,20,30]],scalars:{fingerprint:20},result:"scalar",domains:{fingerprint:[0,4294967295]}},
      {name:"row_radix_child",regions:[[5,7,0,10,3,0,8,64,9,128]],scalars:{fingerprint:4294967295,depth:0},result:"scalar",domains:{fingerprint:[0,4294967295],depth:[0,32]}},
      {name:"row_page_columns_patch",regions:[Array(11).fill(0),[1,7,128,4,8,64]],scalars:{firstColumn:0,columnCount:2},result:"region",domains:{firstColumn:[0,2],columnCount:[0,2]}}
    ];
    for(const {name,regions,scalars,result,domains} of cases){
      const options={isolate:true,regionOptions:{kind:"u32",entryDomains:domains}},built=compileNativeLinuxExecutable(p,name,options);
      assert.deepEqual(verifyNativeLinuxExecutable(p,name,built.image,options),built.manifest);
      const file=join(dir,name);writeFileSync(file,built.image,{mode:0o700});
      const header=[...regions.map(r=>r.length),...Object.values(scalars)],payload=regions.flat(),frame=Buffer.alloc(header.length*8+payload.length*4);
      header.forEach((v,i)=>frame.writeBigUInt64LE(BigInt(v),8*i));
      payload.forEach((v,i)=>frame.writeUInt32LE(v,8*header.length+4*i));
      const r=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());
      const expected=runNativeProgram(p,name,{s:regions[0],...(regions.length===2?{patch:regions[1]}:{}),...scalars});
      if(result==="scalar"){assert.equal(r.stdout.length,8);assert.equal(r.stdout.readBigInt64LE(),BigInt(expected));}
      else{assert.equal(r.stdout.length,regions[0].length*4);assert.deepEqual(Array.from({length:regions[0].length},(_,i)=>BigInt(r.stdout.readUInt32LE(i*4))),Array.from(expected,BigInt));}
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("resident column descriptors preserve mixed values through copy-on-write and complete retirement",()=>{
  const memory=createStorageMemory(),fields=[{name:"id",type:"int"},...Array.from({length:45},(_,i)=>({name:"f"+i,type:i%3===0?"int":i%3===1?"bool":"text"}))],
    key=id=>'["'+id+'"]';
  function entry(id,variant=0){
    const row={id:BigInt(id)};
    for(let i=0;i<45;i++)row["f"+i]=i%3===0?(variant===1?1n<<40n:variant===2?-(1n<<100n):BigInt(i+id)):
      i%3===1?(i+id+variant)%2===0:variant===2?"\ud800\u0000\udfff":variant===1?"\u00e9\u0301":"x";
    return {row};
  }
  const t=createNativeRowTable(fields,[[key(1),entry(1)],[key(2),entry(2)]],{mode:"packed",key:["id"],memory}),
    before=t.storage(),stats=memory.metrics();
  assert.equal(before.pageDescriptorBytes,fields.length*12);
  assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
  const wide=t.prepare(new Map([[key(1),entry(1,1)]]));wide.discard();
  assert.equal(memory.metrics().liveBytes,stats.liveBytes);assert.deepEqual(t.get(key(1)),entry(1));
  t.prepare(new Map([[key(1),entry(1,1)]]))();assert.deepEqual(t.get(key(1)),entry(1,1));
  t.prepare(new Map([[key(2),entry(2,2)]]))();assert.deepEqual(t.get(key(2)),entry(2,2));
  assert.deepEqual([...t.values()],[entry(1,1),entry(2,2)]);
  const after=t.storage();assert.equal(memory.metrics().liveBytes,after.packedBytes+after.directoryBytes);
  assert.ok(after.wideCells>0&&after.s64Cells>0);
  t.prepare(new Map([[key(1),undefined],[key(2),undefined]]))();
  assert.deepEqual(memory.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
  assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
});

test("resident radix leaves preserve exact wide addresses and complete fingerprint collisions",()=>{
  const memory=createStorageMemory(),keysByAddress=new Map(),oracle=new Map(),
    directory=createNativeTupleDirectory(address=>keysByAddress.get(address),{memory,fingerprint:key=>key.startsWith("c")?77:Math.imul(Number(key.slice(1)),0x9e3779b9)>>>0});
  function scope(){
    const created=new Set(),retired=new Set();
    return {
      allocate(Type,n,source){const view=memory.allocate(Type,n,source);created.add(view);return view;},
      drop(view){if(created.delete(view))memory.release(view);else retired.add(view);},
      bind:memory.bind,coordinate:memory.coordinate,resolveNode:memory.resolveNode,
      abort(){for(const view of created)memory.release(view);},
      commit(){for(const view of retired)memory.release(view);}
    };
  }
  function apply(changes){
    const before=memory.metrics(),stats=directory.storage();
    for(const [key,address] of changes)if(address!==undefined)keysByAddress.set(address,key);
    const refused=scope();directory.prepare(changes,refused);refused.abort();
    assert.equal(memory.metrics().liveBytes,before.liveBytes);assert.deepEqual(directory.storage(),stats);
    const accepted=scope();directory.prepare(changes,accepted)();accepted.commit();
    for(const [key,address] of changes)if(address===undefined)oracle.delete(key);else oracle.set(key,address);
    assert.deepEqual([...directory],Array.from(oracle));
    for(const [key,address] of oracle)assert.equal(directory.get(key),address);
    assert.equal(directory.get("c-absent"),undefined);
    assert.equal(memory.metrics().liveBytes,directory.storage().directoryBytes);
  }
  const initial=new Map(Array.from({length:300},(_,i)=>["c"+String(i).padStart(3,"0"),i===299?Number.MAX_SAFE_INTEGER:4294967296+i]));
  for(let i=0;i<300;i++)initial.set("k"+i,i);
  apply(initial);assert.ok(directory.storage().directoryFingerprintCollisions>250&&directory.storage().directoryLeafHeaderBytes>0);
  apply(new Map([["c299",4294967296+2000],["c010",undefined],["k1",undefined]]));
  apply(new Map([...oracle.keys()].map(key=>[key,undefined])));
  assert.equal(memory.metrics().liveBytes,0);assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
});

test("segment-local GS traversal crosses only real segment boundaries and never changes payload",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer),next=seed(790551);
  for(let trial=0;trial<4096;trial++){
    words.fill(0xa5a5a5a5,0,1024);
    const depth=trial%33,branches=Math.min(32-depth,trial%13),h=next(4294967296),cross=trial%5===0&&branches>0?trial%branches:-1,
      absent=trial%7===0&&branches>0?trial%branches:-1;
    let status=1,segment=1,offset=64+branches*128,finalDepth=depth+branches,ordinal=0,visited=branches+1;
    for(let i=0;i<branches;i++){
      const d=(h>>>(31-depth-i))&1,at=16+32*i,child=6+2*d;
      words.set([5,2,0,10,3,0,1,128,1,128],at);
      words[at+child]=i===cross?2:i===absent?0:1;words[at+child+1]=64+128*(i+1);
      if(status===1&&(i===cross||i===absent)){
        if(i===cross){status=3;segment=2;offset=64+128*(i+1);finalDepth=depth+i+1;}
        else{status=2;offset=64+128*i;finalDepth=depth+i;}
        visited=i+1;
      }
    }
    const at=16+32*branches,hashes=[0,h,h,4294967295].sort((a,b)=>a-b);
    words.set([1,4,0,12,10,20,30,40,...hashes],at);
    if(status===1)ordinal=hashes.findIndex(x=>x===h);
    const prior=words.slice(0,1024);
    assert.equal(run["row_radix_traverse$word"](1024,0,1,64,h,depth),1);
    assert.deepEqual(Array.from(words.slice(0,6)),[status,segment,offset,finalDepth,ordinal,visited]);
    assert.deepEqual(words.slice(6,1024),prior.slice(6));
  }
  // Malformed node geometry cannot consume a neighbor or loop.
  words.fill(0);words.set([5,1,0,10,1,0,1,64,1,64],16);
  run["row_radix_traverse$word"](1024,0,1,64,0,0);assert.equal(words[0],4);
  words[19]=4294967295;run["row_radix_traverse$word"](1024,0,1,64,0,0);assert.equal(words[0],4);
});

test("GS traversal crosses actual memory domains with and without shared-memory growth",()=>{
  for(const sharedMemory of [true,false]){
    const memory=createStorageMemory({sharedMemory}),bytes=20*1024*1024,
      root=memory.allocate(Uint32Array,bytes/4),leaf=memory.allocate(Uint32Array,bytes/4),
      [rootDomain,rootOffset]=memory.coordinate(root),[leafDomain,leafOffset]=memory.coordinate(leaf),
      fingerprint=0x12345678,module=storageSharedSlotKernelModule();
    assert.notEqual(rootDomain,leafDomain);
    // One-bit branch digit zero points directly into the second domain.
    root.set([5,1,0,8,0,0,leafDomain,leafOffset]);
    leaf.set([1,1,0,6,0,fingerprint]);
    const first=memory.bindSegment(root,module);
    assert.equal(first.run["row_radix_traverse$word"](first.words,0,first.segment,first.offset,fingerprint,0),1);
    assert.deepEqual(Array.from(first.patch.slice(0,6)),[3,leafDomain,leafOffset,1,0,1]);
    first.patch.fill(0);
    const next=memory.resolveNode(leafDomain,leafOffset),second=memory.bindSegment(next,module);
    assert.equal(second.run["row_radix_traverse$word"](second.words,0,second.segment,second.offset,fingerprint,1),1);
    assert.deepEqual(Array.from(second.patch.slice(0,6)),[1,leafDomain,leafOffset,1,0,1]);
    second.patch.fill(0);
    memory.release(root);memory.release(leaf);
    assert.deepEqual(memory.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
    assert.equal(memory.placementMetrics().domains,0);
  }
});


test("packed row tables preserve exact values and retirement in nonshared memory fallback",()=>{
  const memory=createStorageMemory({sharedMemory:false}),fields=[
    {name:"id",type:"int"},{name:"text",type:"text"},{name:"wide",type:"int"},{name:"flag",type:"bool"}],
    key=i=>'["'+i+'"]',entry=i=>({row:{id:BigInt(i),text:i%2?"\ud800\u0000x":"\ud83d\ude80",wide:i%3?BigInt(i):-(1n<<200n),flag:i%2===0}}),
    oracle=new Map(Array.from({length:300},(_,i)=>[key(i),entry(i)])),
    table=createNativeRowTable(fields,oracle,{mode:"packed",key:["id"],memory});
  assert.equal(memory.placementMetrics().domains,memory.metrics().segments);
  assert.deepEqual([...table],Array.from(oracle));
  const edits=new Map([[key(0),entry(0)],[key(1),{row:{id:1n,text:"",wide:1n<<120n,flag:false}}],[key(2),undefined]]);
  table.prepare(edits)();
  for(const [k,v] of edits)if(v)oracle.set(k,v);else oracle.delete(k);
  assert.deepEqual([...table],Array.from(oracle));
  table.prepare(new Map([...oracle.keys()].map(k=>[k,undefined])))();
  assert.deepEqual(memory.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
  assert.equal(memory.placementMetrics().domains,0);
});


test("GS span directory inserts, removes and resolves exact physical slots in sorted order",()=>{
  const memory=new WebAssembly.Memory({initial:1,maximum:256,shared:true}),
    run=new WebAssembly.Instance(storageSharedSlotKernelModule(),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer),base=8,capacity=32,rand=seed(73319),
    records=Array.from({length:24},(_,i)=>{
      const header=1024+i*1024,stride=8+8*(i%4),slots=16,segment=1+i%3;
      return {header,start:header+32,stride,slots,segment};
    }),order=records.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=rand(i+1);[order[i],order[j]]=[order[j],order[i]];}
  for(const i of order){
    const r=records[i],before=words[base];
    assert.equal(run["row_span_directory_insert$word"](words.length,0,base,capacity,r.start,r.stride,r.slots,r.segment,r.header),1);
    assert.equal(words[0],1);assert.equal(words[base],before+1);
    for(let slot=0;slot<r.slots;slot++)words[r.header/4+(slot>>>5)]|=1<<(slot&31);
  }
  assert.equal(words[base],records.length);
  const sorted=[...records].sort((a,b)=>a.start-b.start);
  for(let i=0;i<sorted.length;i++){
    const r=sorted[i],at=base+1+5*i;
    assert.deepEqual(Array.from(words.slice(at,at+5)),[r.start,r.stride,r.slots,r.segment,r.header]);
    for(let slot=0;slot<r.slots;slot++){
      const offset=r.start+slot*r.stride;
      run["row_span_directory_lookup$word"](words.length,0,base,capacity,offset,r.stride);
      assert.deepEqual(Array.from(words.slice(0,6)),[1,r.segment,r.header,slot,r.stride,r.slots]);
    }
    run["row_span_directory_lookup$word"](words.length,0,base,capacity,r.start+1,r.stride);
    assert.equal(words[0],4);
  }
  const first=sorted[0];
  run["row_span_directory_lookup$word"](words.length,0,base,capacity,first.start-8,8);
  assert.equal(words[0],2);
  assert.equal(run["row_span_directory_insert$word"](words.length,0,base,capacity,first.start,first.stride,first.slots,first.segment,first.header),1);
  assert.equal(words[0],2);assert.equal(words[base],records.length);
  for(const i of order.filter((_,i)=>i%2===0)){
    const r=records[i],before=words[base];
    assert.equal(run["row_span_directory_remove$word"](words.length,0,base,r.start,r.segment,r.header),1);
    assert.equal(words[0],1);assert.equal(words[base],before-1);
    run["row_span_directory_lookup$word"](words.length,0,base,capacity,r.start,r.stride);
    assert.equal(words[0],2);
  }
  assert.equal(words[base],records.length-12);
  for(const i of order.filter((_,i)=>i%2===1)){
    const r=records[i];assert.equal(run["row_span_directory_remove$word"](words.length,0,base,r.start,r.segment,r.header),1);
    assert.equal(words[0],1);
  }
  assert.equal(words[base],0);
});

test("GS sparse variable columns build exact offsets, distinguish empty values and reject malformed lengths",()=>{
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer,0,4096),next=seed(8918),base=16;
  for(let trial=0;trial<4096;trial++){
    const values=Array.from({length:128},(_,i)=>trial%129===0?undefined:next(4)?next(23):undefined),present=values.flatMap((v,i)=>v===undefined?[]:[[i,v]]),
      total=present.reduce((a,[,n])=>a+n,0),length=6+present.length+Math.ceil(total/2);
    words.fill(0x5a5a5a5a);words.fill(0,base,base+length);
    for(let i=0;i<present.length;i++){
      const [slot,size]=present[i];words[base+(slot>>>5)]|=1<<(slot&31);words[base+5+i]=size;
    }
    words[base+4]=present.length;
    for(let i=6+present.length;i<length;i++)words[base+i]=next(4294967296);
    const invalid=trial%7===0&&present.length>0;
    if(invalid)words[base+5]=4294967295;
    const before=words.slice(),expected=before.slice();
    if(!invalid){
      let offset=0;
      for(let i=0;i<present.length;i++){expected[base+5+i]=offset;offset+=present[i][1];}
      expected[base+5+present.length]=offset;
    }
    assert.equal(run["row_variable_build$word"](length,base*4),Number(!invalid));
    assert.deepEqual(words,expected);
    if(!invalid)for(let slot=0;slot<128;slot++)
      assert.equal(Number(run["row_variable_slot$word"](length,base*4,slot)),present.findIndex(([i])=>i===slot)+1);
  }
});

test("segment traversal and variable offsets execute as checked standalone Linux images",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),dir=mkdtempSync(join(tmpdir(),"gs-variable-column-"));
  try{
    const traversal=Array(64).fill(0);
    traversal.splice(8,10,5,2,0,10,3,0,1,128,2,192);
    traversal.splice(32,8,1,2,0,8,10,20,7,11);
    for(const [name,s,args,domains] of [
      ["row_radix_traverse",traversal,{segment:1,nodeOffset:32,fingerprint:11,depth:0},{segment:[1,4294967295],nodeOffset:[32,4294967288],fingerprint:[0,4294967295],depth:[0,32]}],
      ["row_variable_build",[5,0,0,0,2,0,5,0,0xabcd,0xdeadbeef,0x1234],{},{}]
    ]){
      const opts={isolate:true,regionOptions:{kind:"u32",entryDomains:domains}},built=compileNativeLinuxExecutable(p,name,opts);
      assert.deepEqual(verifyNativeLinuxExecutable(p,name,built.image,opts),built.manifest);
      const file=join(dir,name);writeFileSync(file,built.image,{mode:0o700});
      const header=[s.length,...Object.values(args)],frame=Buffer.alloc(8*header.length+4*s.length);
      header.forEach((v,i)=>frame.writeBigUInt64LE(BigInt(v),8*i));
      s.forEach((v,i)=>frame.writeUInt32LE(v,8*header.length+4*i));
      const r=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,4*s.length);
      assert.deepEqual(Array.from({length:s.length},(_,i)=>BigInt(r.stdout.readUInt32LE(4*i))),Array.from(runNativeProgram(p,name,{s,...args}),BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("resident text and wide integer payloads share exact lifetime through compaction and rollback",()=>{
  const memory=createStorageMemory(),fields=[{name:"id",type:"int"},{name:"text",type:"text"},{name:"v",type:"int"}],
    key=i=>'["'+i+'"]',strings=["","\ud800\u0000\udfff","\u00e9\u0301","\ud83d\ude80","a".repeat(220000)],
    entry=(i,variant=0)=>({row:{id:BigInt(i),text:strings[variant?variant%strings.length:i%4],
      v:variant===2?-(1n<<8193n):variant===3?1n<<2001n:variant===1?9n:i%9===0?-(1n<<BigInt(70+i%100)):BigInt(i)}});
  const oracle=new Map(Array.from({length:1200},(_,i)=>[key(i),entry(i)])),
    table=createNativeRowTable(fields,oracle,{mode:"packed",key:["id"],memory});
  function exact(){
    assert.deepEqual([...table],Array.from(oracle));const s=table.storage();
    assert.equal(memory.metrics().liveBytes,s.packedBytes+s.directoryBytes);
    assert.equal(s.wideCells,[...oracle.values()].filter(e=>e.row.v<-(1n<<63n)||e.row.v>(1n<<63n)-1n).length);
    return s;
  }
  function apply(changes){
    const before=memory.metrics(),s=table.storage(),p=table.prepare(changes);
    p.discard();assert.equal(memory.metrics().liveBytes,before.liveBytes);assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
    assert.deepEqual(table.storage(),s);
    table.prepare(changes)();for(const [k,v] of changes)if(v)oracle.set(k,v);else oracle.delete(k);
    return exact();
  }
  const initial=exact();assert.ok(initial.textPayloadBytes>0&&initial.widePayloadBytes>0);
  apply(new Map([[key(0),entry(0,1)],[key(1),entry(1,2)],[key(2),entry(2,3)],[key(3),entry(3,4)]]));
  assert.equal(table.get(key(3)).row.text.length,220000);
  apply(new Map([...oracle.keys()].filter((_,i)=>i>=100&&i%128!==0).map(k=>[k,undefined])));
  apply(new Map([...oracle].map(([k,{row}])=>[k,{row:{...row,v:1n,text:""}}])));
  assert.equal(table.storage().widePayloadBytes,0);assert.equal(table.storage().wideDescriptorBytes,0);
  apply(new Map([...oracle.keys()].map(k=>[k,undefined])));
  assert.deepEqual(memory.metrics(),{liveBytes:0,liveExtents:0,reservedBytes:0,segments:0});
  assert.equal(memory.placementMetrics().coordinateRegistryEntries,0);
});



test("row-page rejects wraparound strides, negative counts, and corrupted directory shapes",()=>{
  const p=compileNative(source);
  const base=8,capacity=4,arenaWords=64;
  // row_span_directory_insert: stride=33554432 * slots=128 wraps u32_mul to 0
  const wrapInsert=Array(arenaWords).fill(0);
  const insWrap=runNativeProgram(p,"row_span_directory_insert",{
    s:wrapInsert,base,capacity,start:64,stride:33554432,slots:128,segment:1,header:32
  });
  assert.equal(Number(insWrap[0]),2,"wraparound stride*slots must be rejected");
  // row_span_directory_insert: negative count
  const negCountIns=Array(arenaWords).fill(0);negCountIns[base]=-1;
  const insNeg=runNativeProgram(p,"row_span_directory_insert",{
    s:negCountIns,base,capacity,start:64,stride:8,slots:1,segment:1,header:32
  });
  assert.equal(Number(insNeg[0]),2,"negative directory count must be rejected");
  // row_span_directory_remove: base<8, count<0, out-of-bounds count
  const remBadBase=runNativeProgram(p,"row_span_directory_remove",{
    s:Array(arenaWords).fill(0),base:4,start:64,segment:1,header:32
  });
  assert.equal(Number(remBadBase[0]),2,"remove with base<8 must be rejected");
  const remNegArr=Array(arenaWords).fill(0);remNegArr[base]=-1;
  assert.equal(Number(runNativeProgram(p,"row_span_directory_remove",{
    s:remNegArr,base,start:64,segment:1,header:32
  })[0]),2,"remove with negative count must be rejected");
  const remOobArr=Array(arenaWords).fill(0);remOobArr[base]=100;
  assert.equal(Number(runNativeProgram(p,"row_span_directory_remove",{
    s:remOobArr,base,start:64,segment:1,header:32
  })[0]),2,"remove with out-of-bounds count must be rejected");
  // row_span_directory_lookup: base<8, capacity<=0, count<0
  assert.equal(Number(runNativeProgram(p,"row_span_directory_lookup",{
    s:Array(arenaWords).fill(0),base:4,capacity,offset:64,bytes:8
  })[0]),4,"lookup with base<8 must fail closed");
  assert.equal(Number(runNativeProgram(p,"row_span_directory_lookup",{
    s:Array(arenaWords).fill(0),base,capacity:0,offset:64,bytes:8
  })[0]),4,"lookup with capacity<=0 must fail closed");
  const lkNeg=Array(arenaWords).fill(0);lkNeg[base]=-1;
  assert.equal(Number(runNativeProgram(p,"row_span_directory_lookup",{
    s:lkNeg,base,capacity,offset:64,bytes:8
  })[0]),4,"lookup with negative count must fail closed");
  // row_span_directory_lookup: corrupted entry with overflowing stride*slots
  const lkWrap=Array(arenaWords).fill(0);
  lkWrap[base]=1;
  lkWrap[base+1]=64;lkWrap[base+2]=33554432;lkWrap[base+3]=128;lkWrap[base+4]=1;lkWrap[base+5]=32;
  lkWrap[8]=1;
  assert.equal(Number(runNativeProgram(p,"row_span_directory_lookup",{
    s:lkWrap,base,capacity,offset:64,bytes:8
  })[0]),4,"lookup with overflowing stride*slots must fail closed");
  // row_span_directory_lookup: corrupted unsorted entry start > offset
  const lkUnsorted=Array(arenaWords).fill(0);
  lkUnsorted[base]=2;
  lkUnsorted[base+1]=96;lkUnsorted[base+2]=8;lkUnsorted[base+3]=2;lkUnsorted[base+4]=1;lkUnsorted[base+5]=64;
  lkUnsorted[base+6]=32;lkUnsorted[base+7]=8;lkUnsorted[base+8]=2;lkUnsorted[base+9]=1;lkUnsorted[base+10]=0;
  assert.equal(Number(runNativeProgram(p,"row_span_directory_lookup",{
    s:lkUnsorted,base,capacity,offset:64,bytes:8
  })[0]),4,"lookup with unsorted start>offset must fail closed");
  // row_variable_build: negative slot length (-1) must be rejected
  const varNeg=[1,0,0,0,1,0xffffffff,0,0,0,0];
  const varOut=runNativeProgram(p,"row_variable_build",{s:varNeg});
  assert.deepEqual(Array.from(varOut,Number),varNeg,"row_variable_build must leave input unchanged for negative slot length");
  // row_radix_bound & row_radix_traverse: negative leaf population/count rejected
  assert.equal(Number(runNativeProgram(p,"row_radix_bound",{
    s:[1,-1,0,0,0,0,0,0],fingerprint:7
  })),0,"row_radix_bound must reject negative population");
  const radTrav=Array(64).fill(0);
  radTrav.splice(32,4,1,-1,0,0);
  assert.equal(Number(runNativeProgram(p,"row_radix_traverse",{
    s:radTrav,segment:1,nodeOffset:32,fingerprint:7,depth:0
  })[0]),4,"row_radix_traverse must reject negative leaf count");
});

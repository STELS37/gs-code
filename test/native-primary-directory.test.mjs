import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createNativeIntegerDirectory,createNativeTupleDirectory,createNativeSlotOrder,nativePrimaryKeyFingerprint} from "../src/native-primary-directory.mjs";
import {createNativeRelations} from "../src/native-relations.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {bootstrapTargets,emitBootstrapTarget} from "../src/selfhost/bootstrap-targets.mjs";
import {kernelHex} from "../scripts/legacy-archive/generated/native-primary-directory.mjs";

const key=value=>'["'+String(value)+'"]';
const safe=9007199254740991n;
function random(seed){return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};}
test("adaptive integer directory preserves exact identity, stable order and staged publication",()=>{
  const physicalKeys=new Map(),directory=createNativeIntegerDirectory(address=>physicalKeys.get(address)),oracle=new Map();
  let nextAddress=0;
  function publish(changes){
    const before=[...oracle],stats=directory.storage(),commit=directory.prepare(changes);
    assert.deepEqual([...directory],before);assert.deepEqual(directory.storage(),stats);
    for(const [k,address] of changes){
      if(oracle.has(k))physicalKeys.delete(oracle.get(k));
      if(address===undefined)oracle.delete(k);else{oracle.set(k,address);physicalKeys.set(address,k);}
    }
    commit();
    assert.deepEqual([...directory], [...oracle]);assert.equal(directory.size,oracle.size);
    assert.deepEqual([...directory.keys()],[...oracle.keys()]);
    assert.deepEqual([...directory.values()],[...oracle.values()]);
    for(const [k,address] of oracle){
      const v=BigInt(JSON.parse(k)[0]);
      assert.equal(directory.get(k),address);assert.equal(directory.get(v),address);
      assert.equal(directory.has(k),true);
    }
  }
  const initial=new Map();
  for(let i=-256;i<256;i++)initial.set(key(i),nextAddress++);
  for(const i of [-safe,safe,-safe-1n,safe+1n,1n<<130n,-(1n<<140n),1000000000000n,-1000000000000n])
    initial.set(key(i),nextAddress++);
  publish(initial);
  let stats=directory.storage();
  assert.equal(stats.directoryDenseKeys,512);assert.equal(stats.directoryWideKeys,4);
  assert.equal(stats.directorySparseKeys,8);assert.equal(stats.directoryDensePages,4);
  assert.equal(stats.machineBlockPatches,4);
  const remove=new Map(Array.from({length:120},(_,i)=>[key(i-256),undefined]));
  const refused=directory.prepare(remove);
  assert.deepEqual([...directory],[...oracle]);assert.deepEqual(directory.storage(),stats);
  // Intentionally abandon the prepared root: no cells were published.
  void refused;
  publish(remove);
  assert.ok(directory.storage().denseDemotions>0);
  publish(new Map(Array.from({length:120},(_,i)=>[key(i-256),nextAddress++])));
  assert.ok(directory.storage().densePromotions>stats.densePromotions);
  const victim=key(-200),old=oracle.get(victim),order=[...oracle.keys()];
  publish(new Map([[victim,nextAddress++]]));assert.notEqual(directory.get(victim),old);assert.deepEqual([...directory.keys()],order);
  // Reuse slots after deletion; insertion order is independent of slot order.
  const ids=[key(10),key(11),key(12)],reuse=ids.map(k=>oracle.get(k));
  publish(new Map([...ids.map(k=>[k,undefined]),...reuse.map((address,i)=>[key(100000+i),address])]));
  const next=random(913),pool=Array.from({length:480},(_,i)=>key(i%2?BigInt(i)*1000000007n:BigInt(i)-240n));
  for(let i=0;i<100;i++){
    const changes=new Map();
    for(let j=0;j<15;j++){
      const k=pool[next(pool.length)];
      changes.set(k,next(3)===0?undefined:oracle.get(k)??nextAddress++);
    }
    publish(changes);
  }
  assert.throws(()=>directory.get('["01"]'),/noncanonical/);
  assert.throws(()=>directory.get("bad"),/invalid canonical/);
  assert.throws(()=>directory.prepare(new Map([[key(999999999999n),oracle.values().next().value]])),/occupied physical/);
  const all=new Map([...oracle.keys()].map(k=>[k,undefined]));publish(all);
  assert.equal(directory.storage().directoryBytes,0);assert.equal(directory.storage().directoryOrderPages,0);
});
test("directory supports exact physical coordinates wider than uint32",()=>{
  const rows=new Map(),directory=createNativeIntegerDirectory(address=>rows.get(address));
  const changes=new Map();
  for(let i=0;i<128;i++){const address=2**32+i;changes.set(key(i),address);rows.set(address,key(i));}
  changes.set(key(10000000000000000n),Number.MAX_SAFE_INTEGER);
  rows.set(Number.MAX_SAFE_INTEGER,key(10000000000000000n));
  directory.prepare(changes)();
  assert.deepEqual([...directory],[...changes]);
  assert.equal(directory.get(10000000000000000n),Number.MAX_SAFE_INTEGER);
  assert.equal(directory.storage().machineBlockPatches,0);
  assert.equal(directory.storage().directoryDenseKeys,128);
  assert.ok(directory.storage().directoryBytes>=128*8);
});
const source=readFileSync(new URL("../src/selfhost/primary-directory.gs",import.meta.url),"utf8");
test("GS directory page batched patch reproduces and matches an independent oracle",()=>{
  const p=compileNative(source),t=bootstrapTargets.find(t=>t.source==="selfhost/primary-directory.gs");
  assert.equal(emitBootstrapTarget(p,t),readFileSync(new URL("../src/"+t.output,import.meta.url),"utf8"));
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,384),next=random(419);
  assert.equal(Number(run.primary_key_page_width()),128);
  for(const value of [-safe,-129n,-128n,-1n,0n,127n,128n,safe])
    assert.equal(Number(run.primary_key_page_slot(value)),Number((value%128n+128n)%128n));
  for(let i=0;i<250;i++){
    const n=next(129),input=Array.from({length:384},(_,j)=>j<128?next(0x100000000):j<256?next(144):next(0x100000000));
    const expected=input.slice();
    for(let j=0;j<n;j++)if(input[128+j]<128)expected[input[128+j]]=input[256+j];
    words.set(input);assert.equal(run.primary_key_page_apply(384,0,BigInt(n)),1);
    assert.deepEqual([...words],expected);
    if(i<10)assert.deepEqual(Array.from(runNativeProgram(p,"primary_key_page_apply",{s:input,n}),Number),expected);
    for(let j=0;j<8;j++){const k=next(4096)-2048;assert.equal(Number(run.primary_key_page_get(384,0,BigInt(k))),expected[(k%128+128)%128]);}
  }
});
test("GS directory patch executes as a standalone verified Linux region",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32",recordExtent:384,entryDomains:{n:[0,128]}}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"primary_key_page_apply",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"primary_key_page_apply",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-primary-dir-"));
  try{
    const file=join(dir,"patch");writeFileSync(file,image,{mode:0o700});
    const words=Array(384).fill(0);for(let i=0;i<128;i++){words[i]=i+1;words[128+i]=127-i;words[256+i]=i%3?i+500:0;}
    for(const n of [0,1,31,128]){
      const expected=words.slice();for(let i=0;i<n;i++)expected[words[128+i]]=words[256+i];
      const frame=Buffer.alloc(16+4*words.length);frame.writeBigUInt64LE(384n);frame.writeBigUInt64LE(BigInt(n),8);
      words.forEach((v,i)=>frame.writeUInt32LE(v,16+i*4));
      const r=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,words.length*4);
      assert.deepEqual(Array.from({length:words.length},(_,i)=>r.stdout.readUInt32LE(i*4)),expected);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
const model=`relation rows(id:int,g:int,v:int,label:text) key(id);
relation pairs(a:int,b:text,v:int) key(a,b);
group count_rows from rows by g:int=row.g aggregate n=count();
group sums from rows by g:int=row.g aggregate n=count(),s=sum(row.v);
action page(g:int)
  collect ids from rows(g=arg.g) as item;
    where true; select item.id; descending true; limit 19;
  endcollect;
  return (ids=local.ids);
end;`;
const initial={rows:Array.from({length:2048},(_,i)=>({id:i-1024,g:i%7,v:i-1024,label:"x"})),pairs:[{a:1,b:"a",v:1}]};
const up=row=>({relation:"rows",op:"upsert",row}),del=id=>({relation:"rows",op:"delete",key:{id:String(id)}});
const req=(e,changes)=>({expectedRevision:e.describe().revision,changes,limit:0});
function same(a,b){
  for(const relation of ["rows","pairs"])
    assert.deepEqual(a.query({relation,limit:10000}).rows,b.query({relation,limit:10000}).rows);
  for(let g=0;g<7;g++){
    for(const relation of ["count_rows","sums"])assert.deepEqual(a.query({relation,key:{g}}).row,b.query({relation,key:{g}}).row);
    const q={operation:"page",arguments:{g},limit:0};assert.deepEqual(a.preview(q).result,b.preview(q).result);
  }
}
test("packed primary directory participates in index, transaction and journal recovery without changing the format",t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-primary-dir-store-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=openNativeRelationsStore(dir,model,{initial,resources:false,computation:"machine",residency:{primaryStorage:"packed"}});
  const b=createNativeRelations(model,{initial,resources:false,residency:{primaryStorage:"objects"}});
  const stats=a.primaryStorageStats().relations;
  assert.equal(stats.rows.directoryKind,"integer-pages");assert.equal(stats.pairs.directoryKind,"tuple-pages");
  assert.equal(stats.rows.directoryDenseKeys,2048);same(a,b);
  const changes=Array.from({length:1900},(_,i)=>del(i-1024));
  changes.push(up({id:"900719925474099300000",g:2,v:"900719925474099300001",label:"wide"}),up({id:-1000000,g:2,v:-99,label:"sparse"}));
  const before=a.primaryStorageStats();
  a.preview(req(a,changes));assert.deepEqual(a.primaryStorageStats(),before);
  a.apply(req(a,changes));b.apply(req(b,changes));same(a,b);
  assert.ok(a.primaryStorageStats().relations.rows.directoryWideKeys>0);
  const next=random(717);
  for(let j=0;j<24;j++){
    const batch=new Map();
    for(let i=0;i<12;i++){
      const id=next(500)-250;
      batch.set(id,next(3)===0?del(id):up({id,g:next(7),v:next(900)-450,label:"v"+i}));
    }
    const changes=[...batch.values()];a.apply(req(a,changes));b.apply(req(b,changes));
    if(j%6===0)same(a,b);
  }
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,model,{resources:false,computation:"machine",residency:{primaryStorage:"packed"}});
  assert.equal(reopened.describe().headHash,a.describe().headHash);same(reopened,b);
  assert.equal(reopened.primaryStorageStats().relations.rows.directoryWideKeys,1);
});


function fingerprintOracle(text,seed){
  let h=seed>>>0;
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619)>>>0;
  h=Math.imul(h^(h>>>16),2246822507)>>>0;
  h=Math.imul(h^(h>>>13),3266489909)>>>0;
  return (h^(h>>>16))>>>0;
}
test("GS fingerprint preserves exact UTF-16 streaming across arbitrary chunk boundaries",()=>{
  const p=compileNative(source),target=bootstrapTargets.find(t=>t.source==="selfhost/primary-directory.gs");
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const inputs=["","abc","é","e\u0301","\ud800","\udfff","\u0000","世界😀", "x".repeat(383),"x".repeat(384),"x".repeat(385),"😀\ud800漢\u0000".repeat(311)];
  const next=random(531);
  for(let i=0;i<150;i++)inputs.push(Array.from({length:next(1800)},()=>String.fromCharCode(next(65536))).join(""));
  for(const input of inputs)for(const seed of [0,1,0xffffffff,0x9e3779b9]){
    assert.equal(nativePrimaryKeyFingerprint(input,seed),fingerprintOracle(input,seed));
    if(input.length<=384&&input.length<12){
      const words=Array.from({length:384},(_,i)=>i<input.length?input.charCodeAt(i):0);
      assert.equal(Number(runNativeProgram(p,"primary_key_fingerprint",{s:words,count:input.length,seed})),fingerprintOracle(input,seed));
    }
  }
});
test("tuple fingerprint collision never substitutes for exact key equality or logical order",()=>{
  const physical=new Map(),oracle=new Map();
  let reads=0,address=0;
  // Force every key into the same fingerprint range, much worse than
  // the accidental collisions of a 32-bit physical fingerprint.
  const directory=createNativeTupleDirectory(i=>{reads++;return physical.get(i);},{fingerprint:()=>42});
  const items=Array.from({length:1024},(_,i)=>JSON.stringify([String(i%31-15),"a\u0000"+i,i%2===0]));
  items.push(...["","é","e\u0301","\ud800","\udfff","\u0000","東京","😀","\\u0000","a".repeat(500)].map(s=>JSON.stringify(["900719925474099300000",s,true])));
  function commit(changes){
    const before=[...oracle],stats=directory.storage(),publish=directory.prepare(changes);
    assert.deepEqual([...directory],before);assert.deepEqual(directory.storage(),stats);
    for(const [key,next] of changes){
      if(oracle.has(key))physical.delete(oracle.get(key));
      if(next===undefined)oracle.delete(key);else{oracle.set(key,next);physical.set(next,key);}
    }
    publish();
    assert.deepEqual([...directory],[...oracle]);
    for(const [key,value] of oracle){
      reads=0;assert.equal(directory.get(key),value);
      assert.ok(reads<=Math.ceil(Math.log2(oracle.size+1))+1,reads);
    }
    reads=0;assert.equal(directory.get(JSON.stringify(["missing","same fingerprint",false])),undefined);
    assert.ok(reads<=Math.ceil(Math.log2(oracle.size+1))+1);
  }
  commit(new Map(items.map(key=>[key,address++])));
  assert.equal(directory.storage().directoryFingerprintCollisions,items.length-1);
  assert.equal(directory.storage().directoryTupleBuckets,1);
  const moved=items[17],order=[...oracle.keys()];
  commit(new Map([[moved,address++]]));assert.deepEqual([...oracle.keys()],order);
  const deleted=items.slice(0,900),reused=deleted.map(key=>oracle.get(key));
  const replacement=deleted.map((key,i)=>JSON.stringify(["reused",key,i%2===0]));
  const changes=new Map([...deleted.map(key=>[key,undefined]),...replacement.map((key,i)=>[key,reused[i]])]);
  const abandoned=directory.prepare(changes);void abandoned;assert.deepEqual([...directory],[...oracle]);
  commit(changes);
  commit(new Map([...oracle.keys()].slice(15).map(key=>[key,undefined])));
  assert.ok(directory.storage().directoryTuplePartitions<=2);
  const wide=JSON.stringify(["wide",true]);
  commit(new Map([[wide,Number.MAX_SAFE_INTEGER]]));assert.equal(directory.get(wide),Number.MAX_SAFE_INTEGER);
  commit(new Map([...oracle.keys()].map(key=>[key,undefined])));
  assert.equal(directory.storage().directoryBytes,0);
});
test("GS tuple fingerprint has the same standalone Linux execution",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(source),options={isolate:true,regionOptions:{kind:"u32",recordExtent:384,
    entryDomains:{count:[0,384],seed:[0,4294967295]}}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"primary_key_fingerprint",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"primary_key_fingerprint",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-tuple-fingerprint-"));
  try{
    const file=join(dir,"hash");writeFileSync(file,image,{mode:0o700});
    for(const text of ["","α漢字😀\ud800","x".repeat(384),JSON.stringify(["900719925474099300000","a\u0000",true])]){
      const seed=0xe3b29d55,frame=Buffer.alloc(24+384*4);
      frame.writeBigUInt64LE(384n);frame.writeBigUInt64LE(BigInt(text.length),8);frame.writeBigUInt64LE(BigInt(seed),16);
      for(let i=0;i<text.length;i++)frame.writeUInt32LE(text.charCodeAt(i),24+i*4);
      const result=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(result.status,0,result.stderr.toString());
      assert.equal(result.stdout.readBigUInt64LE(),BigInt(fingerprintOracle(text,seed)));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
const tuples=`relation members(chat:int,user:int,kind:text,active:bool,value:int) key(chat,user,kind,active);
relation names(name:text,value:int) key(name);
group totals from members by chat:int=row.chat aggregate n=count(),s=sum(row.value);
action update(chat:int,user:int,kind:text,active:bool,delta:int)
  read row from members(chat=arg.chat,user=arg.user,kind=arg.kind,active=arg.active);
  let next=(present.row?row.value:0)+arg.delta;
  set row(value=local.next);
  read total from totals(chat=arg.chat) after;
  return (value=local.next,count=total.n,sum=total.s);
end;`;
test("composite and text primary pages preserve transactional and replay semantics",t=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-tuple-store-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const names=["","é","e\u0301","\ud800","\udfff","\u0000","😀","東京","__proto__","\"\\", "x".repeat(500)];
  const initial={members:Array.from({length:650},(_,i)=>({chat:i%7,user:i-325,kind:names[i%names.length],active:i%2===0,value:i})),
    names:names.map((name,i)=>({name,value:i}))};
  const a=openNativeRelationsStore(dir,tuples,{initial,resources:false,computation:"machine",residency:{primaryStorage:"packed"}});
  const b=createNativeRelations(tuples,{initial,resources:false,residency:{primaryStorage:"objects"}});
  const check=(x,y)=>{
    // Primary insertion order is canonical. A materialized group has
    // its own residency-dependent enumeration order; compare by its key.
    for(const relation of ["members","names"])assert.deepEqual(x.query({relation,limit:10000}).rows,y.query({relation,limit:10000}).rows);
    for(let chat=0;chat<7;chat++)assert.deepEqual(x.query({relation:"totals",key:{chat}}).row,y.query({relation:"totals",key:{chat}}).row);
    for(const name of names)assert.deepEqual(x.query({relation:"names",key:{name}}).row,y.query({relation:"names",key:{name}}).row);
  };
  check(a,b);
  assert.equal(a.primaryStorageStats().relations.members.directoryKind,"tuple-pages");
  assert.equal(a.primaryStorageStats().relations.names.directoryKind,"tuple-pages");
  const next=random(166);
  for(let i=0;i<64;i++){
    const request={operation:"update",arguments:{chat:next(7),user:i%11===0?"900719925474099300000":next(800)-400,kind:names[next(names.length)],active:next(2)===1,delta:next(30)-10},limit:0};
    assert.deepEqual(a.preview(request).result,b.preview(request).result);
    assert.deepEqual(a.apply(request).result,b.apply(request).result);
  }
  const changes=initial.members.slice(0,530).map(row=>({relation:"members",op:"delete",key:{chat:row.chat,user:row.user,kind:row.kind,active:row.active}}));
  changes.push({relation:"names",op:"delete",key:{name:names[2]}},{relation:"names",op:"upsert",row:{name:"new😀",value:999}});
  const before=a.primaryStorageStats();a.preview(req(a,changes));assert.deepEqual(a.primaryStorageStats(),before);
  a.apply(req(a,changes));b.apply(req(b,changes));check(a,b);
  a.checkpoint();
  const reopened=openNativeRelationsStore(dir,tuples,{resources:false,residency:{primaryStorage:"packed"},computation:"machine"});
  assert.equal(reopened.describe().headHash,a.describe().headHash);check(reopened,b);
});


const sortSource=readFileSync(new URL("../src/selfhost/primary-sort.gs",import.meta.url),"utf8");
test("GS stable physical radix sorting preserves every ordinal and exactly orders the requested suffix",async()=>{
  const p=compileNative(sortSource),target=bootstrapTargets.find(t=>t.source==="selfhost/primary-sort.gs");
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const {kernelHex}=await import("../scripts/legacy-archive/generated/native-primary-sort.mjs");
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports.primary_sort;
  const words=new Uint32Array(memory.buffer,0,529);
  let state=937;
  const next=()=>state=(Math.imul(state,1664525)+1013904223)>>>0;
  for(let j=0;j<540;j++){
    const n=j<9?128:j<18?0:next()%129,passes=j%9,modulus=2**(4*passes);
    const entries=Array.from({length:n},(_,i)=>[j%4===0?0xffffffff:j%4===1?next()%17:j%4===2?(next()|0x80000000)>>>0:next(),i]);
    words.fill(0);
    for(let i=0;i<n;i++){words[i]=entries[i][0];words[128+i]=entries[i][1];}
    const before=Array.from(words);
    assert.equal(run(529,0,BigInt(n),BigInt(passes)),1);
    const base=(passes%2)*256,expected=entries.slice().sort((a,b)=>a[0]%modulus-b[0]%modulus);
    assert.deepEqual(Array.from({length:n},(_,i)=>[words[base+i],words[base+128+i]]),expected);
    if(j===18)assert.deepEqual([...words],Array.from(runNativeProgram(p,"primary_sort",{s:before,n,passes}),Number));
  }
});
test("the same GS radix sort runs in a standalone checked Linux region",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(sortSource),options={isolate:true,regionOptions:{kind:"u32",recordExtent:529,entryDomains:{n:[0,128],passes:[0,8]}}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"primary_sort",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"primary_sort",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-primary-sort-"));
  try{
    const file=join(dir,"sort");writeFileSync(file,image,{mode:0o700});
    for(const [n,passes] of [[0,0],[1,8],[128,1],[128,7],[128,8]]){
      const a=Array.from({length:n},(_,i)=>[((127-i)*31415927)>>>0,i]);
      const input=Buffer.alloc(24+529*4);input.writeBigUInt64LE(529n);input.writeBigUInt64LE(BigInt(n),8);input.writeBigUInt64LE(BigInt(passes),16);
      for(let i=0;i<n;i++){input.writeUInt32LE(a[i][0],24+4*i);input.writeUInt32LE(i,24+4*(128+i));}
      const result=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
      assert.equal(result.status,0,result.stderr.toString());assert.equal(result.stdout.length,529*4);
      const base=(passes%2)*256,modulus=2**(4*passes);
      assert.deepEqual(Array.from({length:n},(_,i)=>[result.stdout.readUInt32LE(4*(base+i)),result.stdout.readUInt32LE(4*(base+128+i))]),
        a.slice().sort((x,y)=>x[0]%modulus-y[0]%modulus));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("radix directory splits only an overflowing leaf, merges sorted survivors, and preserves unrelated branches",()=>{
  const physical=new Map(),oracle=new Map(),directory=createNativeTupleDirectory(i=>physical.get(i),{fingerprint:k=>Number(JSON.parse(k)[0])});
  let address=0;
  const tuple=(h,name)=>JSON.stringify([String(h),name]);
  function commit(changes){
    const before=directory.storage(),prepared=directory.prepare(changes);
    assert.deepEqual(directory.storage(),before);
    for(const [k,v] of changes){
      if(oracle.has(k))physical.delete(oracle.get(k));
      if(v===undefined)oracle.delete(k);else{oracle.set(k,v);physical.set(v,k);}
    }
    prepared();
    assert.deepEqual([...directory],[...oracle]);assert.equal(directory.size,oracle.size);
    for(const [k,v] of oracle)assert.equal(directory.get(k),v);
  }
  const initial=new Map(),first=[];
  for(let d=0;d<16;d++)for(let i=0;i<96;i++){
    const key=tuple(d*2**28+i*2**20+1,"initial"+i);
    initial.set(key,address++);if(!d)first.push(key);
  }
  commit(initial);
  let before=directory.storage();
  assert.equal(before.directoryTupleBranches,1);assert.equal(before.directoryTupleBuckets,16);
  assert.equal(before.tupleMachineSortRows,1536);
  const inserted=tuple(96*2**20+1,"one new row");
  commit(new Map([[inserted,address++]]));
  let after=directory.storage();
  assert.equal(after.tupleRepartitionRows-before.tupleRepartitionRows,97);
  assert.equal(after.tupleSortedInputRows-before.tupleSortedInputRows,0);
  assert.equal(after.tupleBranchCopies-before.tupleBranchCopies,1);
  assert.equal(after.directoryTupleBranches,2);
  before=after;
  commit(new Map(first.slice(30).map(key=>[key,undefined])));
  after=directory.storage();
  assert.equal(after.tupleSortedInputRows-before.tupleSortedInputRows,0);
  assert.equal(after.directoryTupleBranches,1);
  assert.equal(after.directoryTupleBuckets,16);
  // Two different keys with the same hash, relocation, wide coordinate,
  // sparse updates and rejected preparation all use the same local tree.
  const collision=tuple(1,"collision"),outside=tuple(0xffffffff,"wide");
  before=directory.storage();
  const pending=new Map([[collision,address++],[outside,Number.MAX_SAFE_INTEGER]]);
  const refused=directory.prepare(pending);void refused;assert.deepEqual(directory.storage(),before);
  commit(pending);
  assert.equal(directory.get(outside),Number.MAX_SAFE_INTEGER);
  const next=random(452),pool=Array.from({length:800},(_,i)=>tuple((Math.imul(i,0x9e3779b9)>>>0),i%9?"new":""));
  for(let i=0;i<180;i++){
    const batch=new Map();
    for(let j=0;j<12;j++){
      const k=next(3)?pool[next(pool.length)]:[...oracle.keys()][next(oracle.size)];
      if(k!==undefined)batch.set(k,next(3)===0?undefined:oracle.get(k)??address++);
    }
    commit(batch);
  }
  before=directory.storage();
  const survivor=[...oracle.keys()][0];
  commit(new Map([...oracle.keys()].filter(k=>k!==survivor).map(k=>[k,undefined])));
  assert.equal(directory.storage().directoryTupleBranches,0);
  assert.equal(directory.storage().tupleSortedInputRows,before.tupleSortedInputRows);
  commit(new Map([[survivor,undefined]]));assert.equal(directory.storage().directoryBytes,0);
});


const orderSource=readFileSync(new URL("../src/selfhost/primary-order.gs",import.meta.url),"utf8");
test("GS order run projection preserves every page interval and arbitrary fragmented order",async()=>{
  const p=compileNative(orderSource),target=bootstrapTargets.find(t=>t.source==="selfhost/primary-order.gs");
  assert.equal(emitBootstrapTarget(p,target),readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const {kernelHex}=await import("../scripts/legacy-archive/generated/native-primary-order.mjs");
  const memory=new WebAssembly.Memory({initial:1}),run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(kernelHex,"hex")),{env:{memory}}).exports;
  const words=new Uint32Array(memory.buffer,0,769);
  const base=129;
  let checks=0;
  for(let n=1;n<=128;n++)for(let start=0;start+n<=128;start++){
    const before=start%2?1:0,after=n%2?0:301,head=before?1:base+start;
    const expected=Array.from({length:256},(_,i)=>{
      const slot=i%128;
      return slot<start||slot>=start+n?0:i<128?slot===start?before:base+slot-1:slot===start+n-1?after:base+slot+1;
    });
    words.fill(0xffffffff);words.set([1,start,n,before,after],256);
    assert.equal(run.primary_order_unpack(769,0,BigInt(base),1n),1);
    assert.deepEqual(Array.from(words.subarray(0,256)),expected);
    assert.equal(run.primary_order_pack(769,0,BigInt(base),BigInt(head)),1);
    assert.deepEqual(Array.from(words.subarray(256,261)),[1,start,n,before,after]);
    if(n===128||n===1&&start%31===0){
      const input=Array(769).fill(0);input.splice(256,5,1,start,n,before,after);
      assert.deepEqual(Array.from(runNativeProgram(p,"primary_order_unpack",{s:input,base,n:1}),Number).slice(0,256),expected);
    }
    checks++;
  }
  assert.equal(checks,8256);
  const next=random(97);
  for(let j=0;j<320;j++){
    const slots=Array.from({length:128},(_,i)=>i);
    for(let i=127;i>0;i--){const at=next(i+1);[slots[i],slots[at]]=[slots[at],slots[i]];}
    slots.length=next(129);
    words.fill(0);
    for(let i=0;i<slots.length;i++){
      const slot=slots[i];words[slot]=i?base+slots[i-1]:0;words[128+slot]=i+1<slots.length?base+slots[i+1]:0;
    }
    const original=Array.from(words.subarray(0,256)),head=slots.length?base+slots[0]:0;
    assert.equal(run.primary_order_pack(769,0,BigInt(base),BigInt(head)),1);
    const count=words[256],runs=Array.from(words.subarray(257,257+4*count));
    assert.equal(runs.filter((_,i)=>i%4===1).reduce((a,b)=>a+b,0),slots.length);
    assert.equal(run.primary_order_unpack(769,0,BigInt(base),BigInt(count)),1);
    assert.deepEqual(Array.from(words.subarray(0,256)),original);
  }
});
test("GS order run expansion executes as a verified standalone Linux region",{skip:process.platform!=="linux"||process.arch!=="x64"},()=>{
  const p=compileNative(orderSource),options={isolate:true,regionOptions:{kind:"u32",recordExtent:769,
    entryDomains:{base:[1,4294967295],n:[0,128]}}};
  const {image,manifest}=compileNativeLinuxExecutable(p,"primary_order_unpack",options);
  assert.deepEqual(verifyNativeLinuxExecutable(p,"primary_order_unpack",image,options),manifest);
  const dir=mkdtempSync(join(tmpdir(),"gs-order-runs-"));
  try{
    const file=join(dir,"unpack");writeFileSync(file,image,{mode:0o700});
    for(const [base,runs] of [[1,[0,128,0,129]],[257,[17,30,128,319,62,44,303,1025]],[129,[127,1,0,0]]]){
      const n=runs.length/4,args=[769,base,n],input=Buffer.alloc(24+769*4),words=Array(769).fill(0);
      words[256]=n;words.splice(257,runs.length,...runs);
      args.forEach((v,i)=>input.writeBigUInt64LE(BigInt(v),8*i));words.forEach((v,i)=>input.writeUInt32LE(v,24+4*i));
      const r=spawnSync(file,[],{input,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,769*4);
      const expected=runNativeProgram(p,"primary_order_unpack",{s:words,base,n});
      assert.deepEqual(Array.from({length:769},(_,i)=>BigInt(r.stdout.readUInt32LE(4*i))),Array.from(expected,BigInt));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test("compressed physical order shares run pages, expands only irregular pages and recompresses exact survivors",()=>{
  const order=createNativeSlotOrder(128),oracle=[];
  function publish(changes){
    const before=order.storage(),prepared=order.prepare(changes);
    assert.deepEqual(order.storage(),before);assert.deepEqual([...order.values()],oracle.map(c=>c-1));
    for(const [old,next] of changes){
      if(old===next)continue;
      if(old){const at=oracle.indexOf(old);assert.ok(at>=0);oracle.splice(at,1,...(next?[next]:[]));}
      else if(next)oracle.push(next);
    }
    prepared.publish();
    assert.equal(order.size,oracle.length);
    assert.deepEqual([...order.values()],oracle.map(c=>c-1));
    const ranges=[...order.ranges()];
    assert.deepEqual(ranges.flatMap(([at,n])=>Array.from({length:n},(_,i)=>at+i)),oracle.map(c=>c-1));
    for(const [at,n] of ranges)assert.equal(Math.floor(at/128),Math.floor((at+n-1)/128));
    assert.ok(order.storage().orderRunSlots<=oracle.length);
  }
  publish(Array.from({length:4096},(_,i)=>[0,i+1]));
  let before=order.storage();
  assert.equal(before.orderRunPages,32);assert.equal(before.orderRunSlots,4096);
  assert.equal(before.orderBufferBytes,0);assert.equal(before.orderAppendRanges,32);
  const refused=order.prepare([[64,0],[0,8193]]);void refused;
  assert.deepEqual(order.storage(),before);
  publish([[64,0]]);
  let after=order.storage();
  assert.equal(after.orderExplicitPages,0);assert.equal(after.orderRunPages,32);
  assert.equal(after.orderExpandedPages,before.orderExpandedPages);
  assert.equal(after.orderRuns,33);assert.equal(after.orderBufferBytes,0);
  publish(Array.from({length:63},(_,i)=>[i+1,0]));
  after=order.storage();
  assert.equal(after.orderRuns,32);assert.equal(after.orderBufferBytes,0);
  publish([[65,0],[128,0]]);
  assert.equal(order.storage().orderBufferBytes,0);
  // A genuinely fragmented page widens to explicit links, then
  // returns to compact runs when the surviving order simplifies.
  const start=8193;
  publish(Array.from({length:128},(_,i)=>[0,start+i]));
  before=order.storage();
  publish(Array.from({length:17},(_,i)=>[start+2*i+1,0]));
  after=order.storage();
  assert.equal(after.orderExpandedPages-before.orderExpandedPages,1);
  assert.equal(after.orderNativeExpansions-before.orderNativeExpansions,1);
  assert.equal(after.orderExplicitPages,1);assert.equal(after.orderBufferBytes,1024);
  before=after;
  publish([[start+127,0]]);
  after=order.storage();
  assert.equal(after.orderShapeElisions-before.orderShapeElisions,1);
  assert.equal(after.orderShapeChecks,before.orderShapeChecks);
  before=after;
  publish(oracle.filter(c=>c>=start&&c<start+34).map(c=>[c,0]));
  after=order.storage();
  assert.equal(after.orderExplicitPages,0);assert.equal(after.orderBufferBytes,0);
  assert.equal(after.orderRecompressedPages-before.orderRecompressedPages,1);
  assert.equal(after.orderNativeShapes-before.orderNativeShapes,1);
  publish(oracle.filter(c=>c>=start&&c<start+128).map(c=>[c,0]));
  const next=random(1271);
  let vacant=10000;
  for(let i=0;i<200;i++){
    const changes=[];
    for(let j=0;j<8;j++){
      const old=oracle.length&&next(3)===0?oracle[next(oracle.length)]:0;
      if(old&&!changes.some(c=>c[0]===old))changes.push([old,next(2)?vacant++:0]);
      else changes.push([0,vacant++]);
    }
    publish(changes);
  }
  publish([[0,2**53-1],[0,2**53]]);
  publish([[2**53-1,0],[2**53,0]]);
  publish(oracle.map(c=>[c,0]));
  assert.equal(order.pages,0);assert.equal(order.storage().orderBufferBytes,0);
});


test("resident primary directory patch is an exact independent-region operation",()=>{
  const source=readFileSync(new URL("../src/selfhost/primary-directory.gs",import.meta.url),"utf8"),p=compileNative(source),
    target=bootstrapTargets.find(t=>t.output==="../scripts/legacy-archive/generated/native-primary-directory-resident.mjs"),
    generated=emitBootstrapTarget(p,target);
  assert.equal(generated,readFileSync(new URL("../src/"+target.output,import.meta.url),"utf8"));
  const hex=JSON.parse(generated.match(/export const kernelHex=(.*);/)[1]),memory=new WebAssembly.Memory({initial:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(hex,"hex")),{env:{memory}}).exports,
    words=new Uint32Array(memory.buffer,0,512),next=random(90813);
  for(let trial=0;trial<2048;trial++){
    words.fill(0xdeadbeef);
    const n=trial%129,at=16,patchAt=160,expected=Array.from(words);
    for(let i=0;i<128;i++)words[at+i]=next(4294967296);
    for(let i=0;i<n;i++){words[patchAt+2*i]=next(135);words[patchAt+2*i+1]=next(4294967296);}
    expected.splice(0,words.length,...words);
    for(let i=0;i<n;i++){const slot=words[patchAt+2*i];if(slot<128)expected[at+slot]=words[patchAt+2*i+1];}
    assert.equal(run["primary_key_page_resident$word"](128,at*4,Math.max(2,2*n),patchAt*4,n),1);
    assert.deepEqual(Array.from(words),expected);
  }
  if(process.platform==="linux"&&process.arch==="x64"){
    const opts={isolate:true,regionOptions:{kind:"u32",entryDomains:{n:[0,128]}}},
      built=compileNativeLinuxExecutable(p,"primary_key_page_resident",opts);
    assert.deepEqual(verifyNativeLinuxExecutable(p,"primary_key_page_resident",built.image,opts),built.manifest);
    const dir=mkdtempSync(join(tmpdir(),"gs-primary-resident-"));
    try{
      const file=join(dir,"patch");writeFileSync(file,built.image,{mode:0o700});
      const s=Array(128).fill(7),patch=[0,23,127,4294967295,128,99,0,54],n=4,
        frame=Buffer.alloc(24+4*(s.length+patch.length));
      [s.length,patch.length,n].forEach((v,i)=>frame.writeBigUInt64LE(BigInt(v),8*i));
      [...s,...patch].forEach((v,i)=>frame.writeUInt32LE(v,24+i*4));
      const r=spawnSync(file,[],{input:frame,env:{PATH:""},timeout:10000});
      assert.equal(r.status,0,r.stderr.toString());assert.equal(r.stdout.length,s.length*4);
      assert.deepEqual(Array.from({length:128},(_,i)=>BigInt(r.stdout.readUInt32LE(i*4))),Array.from(runNativeProgram(p,"primary_key_page_resident",{s,patch,n}),BigInt));
    }finally{rmSync(dir,{recursive:true,force:true});}
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,openSync,closeSync,ftruncateSync,writeSync,unlinkSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../src/native-machine-linux-verify.mjs";
import {openNativeResidentExecution} from "../src/native-deployment.mjs";
import {openNativeMappedIndexSearch} from "../src/native-index-search.mjs";
import {hashObject} from "../src/snapshot.mjs";
const linux=process.platform==="linux"&&process.arch==="x64";
const fixture=t=>{
  const root=mkdtempSync(join(tmpdir(),"gs-mapped-file-test-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
};
function frame(value,records=5){
  const bytes=Buffer.alloc(20);
  bytes.writeBigUInt64LE(1n,0);bytes.writeBigUInt64LE(BigInt(records),8);bytes.writeUInt32LE(value,16);
  return bytes;
}
test("verified Linux resident file mapping reads unaligned sparse-file offsets above four GiB without copying payload",{skip:!linux},async t=>{
  const root=fixture(t),file=join(root,"data"),exe=join(root,"entry"),offset=4294967296+4101,
    program=compileNative("fn mapped_read(q:ints,rows:ints)->ints=ints_set(q,0,ints_get(rows,ints_get(q,0,0),0));"),
    verification={isolate:true,regionOptions:{kind:"u32",resident:{capacityBytes:16},fileRegion:{offset,records:5}}},
    artifact=compileNativeLinuxExecutable(program,"mapped_read",verification);
  assert.deepEqual(verifyNativeLinuxExecutable(program,"mapped_read",artifact.image,verification),artifact.manifest);
  assert.equal(artifact.manifest.runtime.filePayloadCopies,0);
  assert.equal(artifact.manifest.input.fileRegion.offset,offset);
  assert.equal(artifact.manifest.runtime.isolation.allowed.find(x=>x.number===9).alternatives.length,2);
  const bad=Buffer.from(artifact.image);
  bad[artifact.manifest.runtime.isolation.filterOffset+8]^=1;
  assert.throws(()=>verifyNativeLinuxExecutable(program,"mapped_read",bad,verification),/effect filter/);
  writeFileSync(exe,artifact.image,{mode:0o700});
  let fd=openSync(file,"w+"),session;
  try{
    ftruncateSync(fd,offset+20);
    const data=Buffer.alloc(20);
    for(let i=0;i<5;i++)data.writeUInt32LE(100+i,i*4);
    assert.equal(writeSync(fd,data,0,data.length,offset),data.length);
    const run=bytes=>spawnSync(exe,[],{input:bytes,stdio:["pipe","pipe","pipe",fd],env:{PATH:""},timeout:10000});
    const r=run(Buffer.concat([frame(4),frame(0),frame(2)]));
    assert.equal(r.status,0,r.error?.message??String(r.signal));assert.equal(r.stdout.length,60);
    assert.deepEqual([16,36,56].map(i=>r.stdout.readUInt32LE(i)),[104,100,102]);
    const invalid=run(frame(0,4));assert.equal(invalid.status,3);assert.equal(invalid.stdout.length,0);
    const missing=spawnSync(exe,[],{input:frame(0),env:{PATH:""},timeout:10000});
    assert.equal(missing.status,3);
    session=openNativeResidentExecution(program,"mapped_read",artifact.image,{verification,fileDescriptor:fd,timeout:10000});
    await assert.rejects(session.run(frame(0,4)),/invalid resident file region extent/);
    assert.equal((await session.run(frame(3))).stdout.readUInt32LE(),103);
    unlinkSync(file);closeSync(fd);fd=undefined;
    assert.equal((await session.run(frame(1))).stdout.readUInt32LE(),101);
    assert.equal((await session.close()).status,0);session=undefined;
  }finally{if(fd!==undefined)closeSync(fd);if(session)await session.abort();}
  writeFileSync(file,Buffer.alloc(16));fd=openSync(file,"r");
  try{
    const short=spawnSync(exe,[],{input:frame(0),stdio:["pipe","pipe","pipe",fd],env:{PATH:""},timeout:10000});
    assert.equal(short.status,3);assert.equal(short.stdout.length,0);
    assert.throws(()=>openNativeResidentExecution(program,"mapped_read",artifact.image,{verification,fileDescriptor:fd}),/borrowed file extent/);
  }finally{closeSync(fd);}
});
test("mapped GS index searches full and narrow ranges and emits only original ordinals",{skip:!linux},async t=>{
  const root=fixture(t),file=join(root,"index"),offset=107,count=5000,entryBytes=36,
    rows=Array.from({length:count},(_,i)=>[hashObject(["mapped index",i]),i]).sort((a,b)=>a[0]<b[0]?-1:1),
    bytes=Buffer.alloc(offset+count*entryBytes);
  for(let i=0;i<count;i++){
    bytes.write(rows[i][0],offset+i*entryBytes,32,"hex");bytes.writeUInt32LE(rows[i][1],offset+i*entryBytes+32);
  }
  writeFileSync(file,bytes);let fd=openSync(file,"r"),session;
  try{
    const opening=openNativeMappedIndexSearch({fileDescriptor:fd,offset,rows:count,capacity:31,timeout:10000});
    closeSync(fd);fd=undefined;session=await opening;
    const demands=[],expected=[];
    for(let i=0;i<123;i++){
      const n=(Math.imul(i+1,2654435761)>>>0)%count,lo=i%3===0?0:i%3===1?n:Math.max(0,n-2),
        hi=i%3===0?count:i%3===1?n+1:Math.min(count,n+3);
      demands.push({key:rows[n][0],lo,hi});expected.push(rows[n][1]);
    }
    demands.push({key:"ff".repeat(32),lo:0,hi:count},{key:rows[0][0],lo:1,hi:2},{key:rows[0][0],lo:0,hi:0});
    expected.push(undefined,undefined,undefined);
    assert.deepEqual(await session.findMany(demands),expected);
    assert.deepEqual(await session.findMany(demands.slice(0,3)),expected.slice(0,3));
    const stats=session.stats();
    assert.equal(stats.queries,129);assert.equal(stats.filePayloadCopies,0);
    assert.equal(stats.wireBytes,stats.queries*44+stats.batches*60);
    assert.deepEqual(readFileSync(file),bytes);
    // A same-inode rewrite is not a new authenticated generation.
    const altered=Buffer.from(bytes);altered[offset+31]^=1;writeFileSync(file,altered);
    await assert.rejects(session.findMany(demands.slice(0,1)),/resident borrowed file changed/);
  }finally{if(fd!==undefined)closeSync(fd);if(session)await session.abort();}
});

test("one verified dynamic file image admits different geometries and rejects invalid startup descriptors",{skip:!linux},async t=>{
  const root=fixture(t),file=join(root,"data"),exe=join(root,"entry"),
    program=compileNative("fn f(q:ints,rows:ints)->ints=ints_set(q,0,ints_get(rows,ints_get(q,0,0),0));"),
    verification={isolate:true,regionOptions:{kind:"u32",resident:{capacityBytes:64},fileRegion:{dynamic:true}}},
    artifact=compileNativeLinuxExecutable(program,"f",verification);
  assert.deepEqual(verifyNativeLinuxExecutable(program,"f",artifact.image,verification),artifact.manifest);
  writeFileSync(exe,artifact.image,{mode:0o700});
  const fd=openSync(file,"w+");
  try{
    function boot(offset,records){
      const b=Buffer.alloc(16);b.writeBigUInt64LE(BigInt(offset));b.writeBigUInt64LE(BigInt(records),8);return b;
    }
    const run=data=>spawnSync(exe,[],{input:data,stdio:["pipe","pipe","pipe",fd],env:{PATH:""},timeout:10000});
    for(const [offset,records] of [[7,3],[4099,9],[4294967296+15,5]]){
      ftruncateSync(fd,offset+records*4);
      const bytes=Buffer.alloc(records*4);
      for(let i=0;i<records;i++)bytes.writeUInt32LE(700+i,i*4);
      writeSync(fd,bytes,0,bytes.length,offset);
      const input=Buffer.concat([boot(offset,records),frame(records-1,records),frame(0,records)]);
      const r=run(input);assert.equal(r.status,0,String(r.signal));assert.equal(r.stdout.length,40);
      assert.deepEqual([16,36].map(i=>r.stdout.readUInt32LE(i)),[700+records-1,700]);
      const session=openNativeResidentExecution(program,"f",artifact.image,{verification,fileDescriptor:fd,
        fileGeometry:{offset,records},timeout:10000});
      try{
        assert.equal(session.manifest.imageHash,artifact.manifest.imageHash);
        assert.equal(session.manifest.input.fileRegion.records,records);
        assert.equal((await session.run(frame(1,records))).stdout.readUInt32LE(),701);
        await session.close();
      }finally{await session.abort();}
    }
    for(const [offset,records] of [[0,0],[0,0xffffffffn],[0xffffffffffffffffn,2],[4294967296+15,6]]){
      const r=run(boot(offset,records));assert.equal(r.status,3,JSON.stringify({offset:String(offset),records:String(records),signal:r.signal}));assert.equal(r.stdout.length,0);
    }
    assert.equal(run(Buffer.alloc(8)).status,2);
    assert.equal(run(Buffer.concat([boot(7,1),frame(0,2)])).status,3);
  }finally{closeSync(fd);}
});
test("the precompiled mapped lookup shares its executable inode across different generations and rejects a raced file change",{skip:!linux},async t=>{
  const root=fixture(t),sessions=[],descriptors=[],image=new URL("../src/generated/native-index-search-linux.elf",import.meta.url);
  try{
    for(const [count,entryBytes,offset] of [[257,44,13],[4099,36,4101]]){
      const file=join(root,String(count)),rows=Array.from({length:count},(_,i)=>[hashObject(["generation",count,i]),i]).sort((a,b)=>a[0]<b[0]?-1:1),
        bytes=Buffer.alloc(offset+count*entryBytes);
      for(let i=0;i<count;i++){bytes.write(rows[i][0],offset+i*entryBytes,32,"hex");bytes.writeUInt32LE(rows[i][1],offset+i*entryBytes+32);}
      writeFileSync(file,bytes);const fd=openSync(file,"r");descriptors.push(fd);
      const session=await openNativeMappedIndexSearch({fileDescriptor:fd,offset,rows:count,entryBytes,capacity:17,timeout:10000});
      sessions.push(session);
      const query=[rows[0],rows[count-1],rows[13]];
      assert.deepEqual(await session.findMany(query.map(([key])=>({key,lo:0,hi:count}))),query.map(row=>row[1]));
      const executable=statSync("/proc/"+session.pid+"/exe",{bigint:true}),shared=statSync(image,{bigint:true});
      assert.equal(executable.ino,shared.ino);assert.equal(executable.dev,shared.dev);
      assert.equal(session.manifest.input.fileRegion.records,count*entryBytes/4);
      const opening=openNativeMappedIndexSearch({fileDescriptor:fd,offset,rows:count,entryBytes,capacity:17,timeout:10000});
      bytes[offset+31]^=1;writeFileSync(file,bytes);
      await assert.rejects(opening,/changed during opening/);
      // Even a prefix-proven absence must not outlive a changed inode.
      await assert.rejects(session.findKeys(["ff".repeat(32)],()=>false),/resident borrowed file changed/);
    }
    assert.equal(sessions[0].manifest.imageHash,sessions[1].manifest.imageHash);
  }finally{for(const session of sessions)await session.abort();for(const fd of descriptors)closeSync(fd);}
});

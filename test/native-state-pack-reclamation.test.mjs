import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync,readFileSync,renameSync,statSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import {hashObject} from "../src/snapshot.mjs";
import {maintainNativeStateBlockFiles,readNativeStateBlockFile} from "../src/native-state-block-pack.mjs";

function fixture(t){
  const root=mkdtempSync(path.join(tmpdir(),"gs-state-pack-reclaim-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}
function blocks(root,n){
  const entries=new Map();
  for(let i=0;i<n;i++){
    // Deterministic high-entropy frames expose actual allocated bytes,
    // not merely the number of logical directory entries.
    const value={values:Array.from({length:128},(_,j)=>createHash("sha256").update(i+":"+j).digest("hex"))};
    const key=hashObject(value),raw=Buffer.from(JSON.stringify(value)+"\n");
    entries.set(key,raw);writeFileSync(path.join(root,key+".json"),raw);
  }
  return entries;
}
const file=(root,key)=>path.join(root,key+".json");
function assertValues(root,entries){
  for(const [key,raw] of entries)assert.deepEqual(readNativeStateBlockFile(file(root,key),key).raw,raw);
}
function subset(entries,n){return new Map([...entries].slice(0,n));}

test("physical compaction releases unowned compressed frames and preserves exact live bytes",t=>{
  const root=fixture(t),entries=blocks(root,24),live=subset(entries,3);
  const initial=maintainNativeStateBlockFiles(root,entries);
  assert.equal(initial.packedBlocks,24);assert.equal(initial.after.physicalFiles,1);
  const detached=maintainNativeStateBlockFiles(root,live,{pack:false});
  assert.equal(detached.reclaimedBlocks,21);assert.equal(detached.repackedBlocks,0);
  assert.equal(detached.after.storedBytes,initial.after.storedBytes);
  const compacted=maintainNativeStateBlockFiles(root,live);
  assert.equal(compacted.repackedGroups,1);assert.equal(compacted.repackedBlocks,3);
  assert.equal(compacted.reclaimedFrames,21);assert.ok(compacted.reclaimedFrameBytes>0);
  assert.equal(compacted.after.entries,3);assert.equal(compacted.after.physicalFiles,1);
  assert.ok(compacted.after.allocatedBytes<initial.after.allocatedBytes/4);
  assertValues(root,live);
  for(const key of entries.keys())if(!live.has(key))assert.ok(!existsSync(file(root,key)));
  const again=maintainNativeStateBlockFiles(root,live);
  assert.equal(again.repackedGroups,0);assert.deepEqual(again.before,again.after);
  t.diagnostic(JSON.stringify({before:initial.after,after:compacted.after,reclaimedFrames:compacted.reclaimedFrames,
    reclaimedFrameBytes:compacted.reclaimedFrameBytes}));
});

test("interrupted repacking converges by surviving inode ownership without duplicate frames",t=>{
  const root=fixture(t),staged=fixture(t),entries=blocks(root,12),live=subset(entries,6);
  maintainNativeStateBlockFiles(root,entries);
  for(const [key,raw] of live)writeFileSync(file(staged,key),raw);
  maintainNativeStateBlockFiles(staged,live);
  // The replacement pack is durable but only half its logical names
  // were renamed before interruption. Every surviving name is valid.
  for(const key of [...live.keys()].slice(0,3))renameSync(file(staged,key),file(root,key));
  rmSync(staged,{recursive:true});
  assertValues(root,entries);
  const compacted=maintainNativeStateBlockFiles(root,live);
  assert.equal(compacted.before.physicalFiles,2);
  assert.equal(compacted.repackedGroups,1);assert.equal(compacted.repackedBlocks,6);
  assert.equal(compacted.reclaimedFrames,12);
  assert.equal(compacted.after.physicalFiles,1);
  assert.equal(compacted.after.entries,6);assertValues(root,live);
  assert.deepEqual(maintainNativeStateBlockFiles(root,live).after,compacted.after);
});

test("packing without reclamation preserves every extant logical name",t=>{
  const root=fixture(t),entries=blocks(root,12),live=subset(entries,3),retained=subset(entries,8);
  maintainNativeStateBlockFiles(root,entries);
  maintainNativeStateBlockFiles(root,retained,{pack:false});
  const result=maintainNativeStateBlockFiles(root,live,{reclaim:false});
  assert.equal(result.reclaimedBlocks,0);assert.equal(result.repackedBlocks,8);
  assert.equal(result.reclaimedFrames,4);assert.equal(result.after.entries,8);
  assertValues(root,retained);
});

test("damaged surviving payload cannot replace a verified source inode",t=>{
  const root=fixture(t),entries=blocks(root,12),live=subset(entries,3);
  maintainNativeStateBlockFiles(root,entries);
  maintainNativeStateBlockFiles(root,live,{pack:false});
  const key=live.keys().next().value,target=file(root,key),raw=readFileSync(target);
  const count=raw.readUInt32LE(8);
  for(let i=0;i<count;i++){
    const row=16+i*56;
    if(raw.toString("hex",row,row+32)===key){raw[Number(raw.readBigUInt64LE(row+32))]^=255;break;}
  }
  // Simulate corruption on the shared inode, without replacing its links.
  writeFileSync(target,raw);
  const before=statSync(target,{bigint:true}).ino;
  assert.throws(()=>maintainNativeStateBlockFiles(root,live),/state pack/);
  assert.equal(statSync(target,{bigint:true}).ino,before);
  assert.deepEqual(readFileSync(target),raw);
});

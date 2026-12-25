import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,cpSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {createSnapshot,createSnapshotArena,assertSnapshot,snapshotBlockDirectory,hashObject,jsonChunks,digest} from "../src/snapshot.mjs";
import {snapshotMerkleIdentity,snapshotMerkleDirectory,verifySnapshotMerkleBlock,snapshotMerkleSchema} from "../src/snapshot-merkle.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {engine} from "../src/graph.mjs";
import {createAgentSession} from "../src/agent-session.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
const body=(count=12000)=>({schema:"gs-code/graph-v1",producer:{id:"fixture",version:"1"},
  capabilities:[],inputs:[],nodes:Array.from({length:count},(_,i)=>({id:"n"+String(i).padStart(8,"0"),category:"function",
    name:"f"+i,file:"fixture.ts",start:i,end:i+1,range:{start:i,end:i+1}})),
  edges:[],effects:[],boundaries:[],diagnostics:[],flow:{schema:"gs-code/flow-v1",ports:[],edges:[],boundaries:[]}});
const cold=graph=>snapshotMerkleDirectory(graph).root;
const edit=(graph,nodes)=>{const {snapshotHash,...fields}=graph;return {...fields,nodes};};
const fixture=fileURLToPath(new URL("../examples/http-wallet/",import.meta.url));
const wallet=fileURLToPath(new URL("../examples/wallet/gs-code.json",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
function temp(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-merkle-test-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
test("versioned Merkle roots preserve legacy graph identity and commit only semantic metadata",()=>{
  const original=body(1000),legacy=createSnapshot(original),arena=createSnapshotArena();
  const first=createSnapshot(original,{immutable:true,arena,identity:"merkle"});
  assert.equal(first.snapshotIdentity,snapshotMerkleSchema);
  assert.equal(legacy.snapshotHash,hashObject(original));
  assert.notEqual(first.snapshotHash,legacy.snapshotHash);
  assert.equal(first.snapshotHash,cold(legacy));assert.equal(first.snapshotHash,cold(first));
  const directory=snapshotBlockDirectory(first);
  assert.ok(Object.isFrozen(directory.collections.nodes[0].records[0].range));
  assert.equal(snapshotMerkleIdentity(directory).root,first.snapshotHash);
  const physical=structuredClone({header:directory.header,collections:Object.fromEntries(
    Object.entries(directory.collections).map(([name,refs])=>[name,refs.map(({hash,count})=>({hash,count,filter:"physical",codec:"other"}))]))});
  assert.equal(snapshotMerkleIdentity(physical).root,first.snapshotHash);
  physical.collections.nodes.reverse();assert.notEqual(snapshotMerkleIdentity(physical).root,first.snapshotHash);
  assert.notEqual(cold({...first,producer:{...first.producer,version:"2"}}),first.snapshotHash);
  assert.notEqual(cold({...first,flow:undefined}),first.snapshotHash);
  assertSnapshot(structuredClone(first));assertSnapshot(legacy);
  const forged=structuredClone(first);forged.nodes[0].range.start++;
  assert.throws(()=>assertSnapshot(forged),/fingerprint mismatch/);
  assert.throws(()=>assertSnapshot({...first,snapshotIdentity:"unknown"}),/Unknown snapshot identity/);
  const ref=directory.collections.nodes[0];
  assert.equal(verifySnapshotMerkleBlock(ref,ref.records),true);
  assert.throws(()=>verifySnapshotMerkleBlock(ref,[{id:"corrupted"},...ref.records.slice(1)]),/fingerprint mismatch/);
});
test("arena hashes only changed immutable blocks and keeps exact identity after insertions and removals",()=>{
  const arena=createSnapshotArena(),first=createSnapshot(body(),{immutable:true,arena,identity:"merkle"});
  let previous=first;
  const nodes=first.nodes.slice();nodes[6500]={...nodes[6500],name:"changed"};
  previous=createSnapshot(edit(first,nodes),{immutable:true,arena});
  let stats=arena.stats(previous);
  assert.equal(stats.hashedBlocks,1);assert.ok(stats.hashedRecords<=512);
  assert.equal(stats.hashedRecords+stats.identityReusedRecords,12000);
  assert.equal(previous.snapshotHash,cold(previous));
  let seed=0x12456789;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let i=0;i<24;i++){
    const next=previous.nodes.slice(),pos=random(next.length);
    if(i%3===0)next.splice(pos,0,{...next[pos],id:"extra"+i,name:"insert"});
    else if(i%3===1)next.splice(pos,1);
    else next[pos]={...next[pos],range:{start:pos,end:pos+2}};
    const updated=createSnapshot(edit(previous,next),{immutable:true,arena});
    assert.equal(updated.snapshotHash,cold(updated));
    assert.ok(arena.stats(updated).identityReusedRecords>11000);
    previous=updated;
  }
  const restored=createSnapshot(edit(first,first.nodes),{immutable:true,arena});
  assert.equal(restored.snapshotHash,first.snapshotHash);
  assert.equal(arena.stats(restored).hashedRecords,0);
});
test("sealed identity admission rejects accessors, proxies, sparse arrays and exotic mutable objects",()=>{
  const arena=createSnapshotArena(),original=body(3);
  let external=1;
  const getter=Object.freeze({id:"getter",category:"file",get value(){return external;}});
  for(const item of [getter,new Proxy(original.nodes[0],{}),{...original.nodes[0],value:new Date()},
      {...original.nodes[0],value:[,1]}]){
    const graph={...body(0),nodes:[item]};
    assert.throws(()=>createSnapshot(graph,{immutable:true,arena,identity:"merkle"}),/snapshot (JSON data|data property|array)|plain snapshot|dense snapshot/);
  }
  external++;
  const graph=body(2),mutable=createSnapshot(graph,{identity:"merkle"});
  mutable.nodes[0].range.start++;
  assert.throws(()=>assertSnapshot(mutable),/fingerprint mismatch/);
});
test("durable roots share existing payloads across modes and independently restarted stores",t=>{
  const dir=temp(t),file=path.join(dir,"snapshot.db"),legacy=engine.captureManifest(wallet);
  const arena=engine.createCaptureSession({immutableSnapshots:true,identity:"merkle"}),merkle=arena.captureManifest(wallet);
  let store=openSnapshotStore(file);
  try{
    const first=store.save(legacy);store.close();store=openSnapshotStore(file);
    const old=store.open(first.snapshot);
    assert.equal(old.identity,"legacy");assert.equal(old.merkleRoot,merkle.graph.snapshotHash);
    const second=store.save(merkle);
    assert.equal(second.reusedKnownObjects,second.blocks);assert.equal(second.reusedRoutes,second.blocks);
    assert.equal(second.newObjects,1);
    const view=store.open(second.snapshot);
    assert.equal(view.identity,"merkle");assert.equal(view.merkleRoot,second.snapshot);
    assert.equal(store.verify(second.snapshot).status,"verified");
    assert.equal(store.verify(first.snapshot).status,"verified");
    assert.deepEqual(view.materialize(),merkle.graph);
    assert.deepEqual(old.sources(),view.sources());
  }finally{store.close();}
});
test("pre-Merkle directories are readable and Merkle record reads still verify bytes",t=>{
  const file=path.join(temp(t),"old.db"),legacy=engine.captureManifest(wallet);
  let store=openSnapshotStore(file),saved=store.save(legacy);
  store.close();
  let raw=new DatabaseSync(file);
  try{
    const row=raw.prepare("SELECT data FROM gs_snapshot_objects WHERE hash=?").get(saved.directory);
    const directory=JSON.parse(inflateRawSync(row.data).toString("utf8"));
    delete directory.merkleRoot;
    const bytes=Buffer.from([...jsonChunks(directory)].join(""),"utf8"),oldHash=digest(bytes);
    raw.prepare("INSERT INTO gs_snapshot_objects(hash,raw_bytes,data) VALUES (?,?,?)").run(oldHash,bytes.length,deflateRawSync(bytes));
    raw.prepare("UPDATE gs_snapshot_roots SET directory=? WHERE snapshot=?").run(oldHash,saved.snapshot);
  }finally{raw.close();}
  store=openSnapshotStore(file);
  const merkle=engine.captureManifest(wallet,{identity:"merkle",immutableSnapshots:true});
  let next;
  try{
    assert.equal(store.open(saved.snapshot).merkleRoot,merkle.graph.snapshotHash);
    assert.equal(store.verify(saved.snapshot).status,"verified");
    next=store.save(merkle);
  }finally{store.close();}
  const block=snapshotBlockDirectory(merkle.graph).collections.nodes[0];
  raw=new DatabaseSync(file);
  try{raw.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(Buffer.from("damaged"),block.hash);}
  finally{raw.close();}
  store=openSnapshotStore(file);
  try{
    const view=store.open(next.snapshot);
    assert.equal(view.merkleRoot,next.snapshot);
    assert.throws(()=>view.all("nodes"),/decompression failed|fingerprint mismatch/);
    assert.throws(()=>store.verify(next.snapshot),/decompression failed|fingerprint mismatch/);
  }finally{store.close();}
});

test("Merkle workspace capture refreshes and resumes with the same scheme",t=>{
  const dir=temp(t);cpSync(fixture,dir,{recursive:true});
  const manifest=path.join(dir,"gs-code.json"),file=path.join(dir,"snapshot.db");
  const store=openSnapshotStore(file);
  try{
    const a=createAgentSession({engine,manifest,snapshotStore:store,identity:"merkle"});
    const before=a.status().current.snapshot;
    assert.equal(a.status().current.snapshotIdentity,snapshotMerkleSchema);
    assert.equal(before,engine.captureManifest(manifest,{identity:"merkle"}).graph.snapshotHash);
    const resumed=createAgentSession({engine,manifest,snapshotStore:store,resumeSnapshot:before});
    assert.equal(resumed.status().analysisRuns,0);
    assert.throws(()=>createAgentSession({engine,manifest,snapshotStore:store,resumeSnapshot:before,identity:"legacy"}),/identity mode mismatch/);
    const ledger=path.join(dir,"backend/ledger.py");
    writeFileSync(ledger,readFileSync(ledger,"utf8").replace("100 - 30","100 + 30"));
    const after=resumed.refresh({expectedCurrent:before});
    assert.equal(after.current.snapshot,engine.captureManifest(manifest,{identity:"merkle"}).graph.snapshotHash);
    assert.equal(after.current.snapshotIdentity,snapshotMerkleSchema);
    assert.equal(after.baseline.snapshot,before);assert.ok(after.review.changed);
    assert.ok(after.lastAnalysis.persistentSnapshot.reusedKnownObjects>0);
    assert.equal(store.verify(after.current.snapshot).status,"verified");
  }finally{store.close();}
});
test("standard MCP transport accepts explicit Merkle mode and resumes its persisted root",async t=>{
  const dir=temp(t),db=path.join(dir,"mcp.db");
  async function run(extra){
    const client=new Client({name:"gs-merkle-test",version:"1"});
    try{
      await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--manifest",wallet,"--snapshot-store",db,...extra]}));
      const call=async(name,args={})=>{
        const r=await client.callTool({name,arguments:args});
        assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
      };
      const status=await call("gs_status"),found=await call("gs_find",{query:"transfer",context:{count:1}});
      return {status,found};
    }finally{await client.close();}
  }
  const first=await run(["--snapshot-identity","merkle"]),next=await run(["--snapshot",first.status.current.snapshot]);
  assert.equal(first.status.current.snapshotIdentity,snapshotMerkleSchema);
  assert.equal(next.status.current.snapshot,first.status.current.snapshot);
  assert.equal(next.status.analysisRuns,0);
  assert.deepEqual(next.found,first.found);
});

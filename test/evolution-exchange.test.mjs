import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,writeFileSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {once} from "node:events";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {openEvolutionStore,recordSchema,bundleSchema,writeEvolutionCatalog,readEvolutionCatalog} from "../src/evolution.mjs";
import {createEvolutionInventory,verifyInventoryNode} from "../src/evolution-inventory.mjs";
import {createCatalogPeer,createEvolutionPeerServer,pullEvolution,EvolutionSnapshotChanged} from "../src/evolution-exchange.mjs";

const entry=new URL("../src/mcp-stdio.mjs",import.meta.url).pathname;
function workspace(t){
  const d=mkdtempSync(path.join(tmpdir(),"gs-exchange-test-"));
  t.after(()=>rmSync(d,{recursive:true,force:true}));
  return d;
}
const record=(kind,body)=>{
  const base={schema:recordSchema,kind,body};
  return {...base,id:hashObject(base)};
};
const proposal=n=>record("proposal",{area:"compiler",problem:"Catalog research "+n,hypothesis:"Compare canonical alternatives "+n});
const bundle=records=>({schema:bundleSchema,records});
const ids=records=>records.map(r=>r.id).sort();
function write(dir,records){return writeEvolutionCatalog(dir,bundle(records));}
async function serve(t,dir){
  const server=createEvolutionPeerServer(dir);
  server.listen(0,"127.0.0.1");await once(server,"listening");
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));});
  return "http://127.0.0.1:"+server.address().port;
}
const proofProposal={area:"proof",problem:"Polynomial factorization",hypothesis:"Equivalent forms share behavior"};
async function proof(store){
  return store.contribute({proposal:proofProposal,baseline:"fn f(x:int)->int=x*x+2*x+1;",candidate:"fn f(x:int)->int=(x+1)*(x+1);"});
}
test("persistent inventory is canonical across insertion orders, validates descriptors and preserves old roots",()=>{
  const keys=Array.from({length:600},(_,i)=>hashObject(["inventory",i]));
  const a=createEvolutionInventory(keys),b=createEvolutionInventory();
  for(const key of [...keys].reverse())assert.equal(b.add(key),true);
  assert.equal(b.add(keys[0]),false);
  assert.deepEqual(a.node(),b.node());
  const old=a.snapshot(),root=old.node();
  assert.equal(root.count,600);
  for(const child of root.children)verifyInventoryNode(old.node(child.prefix),child);
  const extra=hashObject(["another",0]);a.add(extra);
  assert.deepEqual(old.node(),root);assert.equal(old.has(extra),false);
  assert.equal(a.has(extra),true);assert.notEqual(a.summary().hash,old.summary().hash);
  const invalid=structuredClone(root);invalid.children[0].count++;
  assert.throws(()=>verifyInventoryNode(invalid),/Invalid evolution inventory/);
  const leaf=createEvolutionInventory(keys.slice(0,5)).node();
  leaf.ids.reverse();
  assert.throws(()=>verifyInventoryNode(leaf),/Invalid evolution inventory/);
});

test("a catalog publication preserves recent immutable pinned roots while other readers advance",t=>{
  const dir=path.join(workspace(t),"catalog"),records=Array.from({length:40},(_,i)=>proposal(i));
  write(dir,records);
  const peer=createCatalogPeer(dir),old=peer.root().root;
  const oldNode=peer.node({root:old.hash,prefix:""});
  write(dir,[proposal(40)]);
  const next=peer.root().root;
  assert.equal(next.count,41);assert.notEqual(next.hash,old.hash);
  assert.deepEqual(peer.node({root:old.hash,prefix:""}),oldNode);
  assert.deepEqual(peer.records({root:old.hash,ids:[records[0].id]}).records,[records[0]]);
  assert.throws(()=>peer.records({root:old.hash,ids:[proposal(40).id]}),/absent/);
  for(let i=41;i<50;i++){write(dir,[proposal(i)]);peer.root();}
  assert.throws(()=>peer.node({root:old.hash,prefix:""}),EvolutionSnapshotChanged);
});

test("HTTP peers replicate only published research, recheck proof receipts, mirror and converge incrementally",async t=>{
  const dir=workspace(t),a=openEvolutionStore(path.join(dir,"author")),b=openEvolutionStore(path.join(dir,"receiver"));
  const selected=await proof(a),records=a.exportBundle(selected.proposal).records;
  assert.equal(selected.status,"positive");
  const source=path.join(dir,"published"),mirror=path.join(dir,"mirror");
  write(source,[...records,...Array.from({length:192},(_,i)=>proposal(i))]);
  const secret=a.propose({area:"agent",problem:"Local private task",hypothesis:"Unpublished"}).record;
  b.recordFriction({stage:"repair",code:"candidate-budget",caseHash:"a".repeat(64),facts:{candidates:1}});
  const url=await serve(t,source);
  const first=await b.sync({peer:url,mirror});
  assert.equal(first.recordsReceived,records.length+192);
  assert.equal(first.mirrored,first.recordsReceived);
  assert.equal(first.divergentReceipts,0);
  assert.equal(first.receiptsCompared,1);
  assert.equal(b.get(selected.evidence).body.report.verdict,"positive");
  assert.throws(()=>b.get(secret.id),/unknown/);
  assert.deepEqual(ids(readEvolutionCatalog(mirror).records),ids(readEvolutionCatalog(source).records));
  assert.ok(readEvolutionCatalog(mirror).records.every(r=>r.kind!=="friction"));
  const stable=await b.sync({peer:url,mirror});
  assert.equal(stable.requests,1);assert.equal(stable.recordsReceived,0);assert.equal(stable.inserted,0);
  const added=proposal(193);write(source,[added]);
  const delta=await b.sync({peer:url,mirror});
  assert.equal(delta.recordsReceived,1);assert.equal(delta.inserted,1);assert.equal(delta.mirrored,1);
  assert.equal(first.strategy,"scan");
  assert.equal(delta.strategy,"merkle");
  assert.ok(delta.skippedSubtrees>0);
  assert.ok(delta.descriptorBytes+delta.recordBytes+delta.requestBodyBytes<first.descriptorBytes+first.recordBytes+first.requestBodyBytes);
  assert.equal(b.get(added.id).id,added.id);
  // A fresh receiver can use an independently served replica even when the
  // original source is not selected.
  const c=openEvolutionStore(path.join(dir,"third"));
  const repeated=await c.sync({peer:mirror});
  assert.equal(repeated.recordsReceived,first.recordsReceived+1);
  assert.equal(c.get(selected.evidence).body.report.verdict,"positive");
  c.propose({area:"runtime",problem:"Local additional research",hypothesis:"Private"});
  assert.equal((await c.sync({peer:mirror})).requests,1);
  const reopened=openEvolutionStore(path.join(dir,"third"));
  assert.equal((await reopened.sync({peer:mirror})).recordsReceived,0);
  // Existing mirror files do not imply they are imported into this journal.
  const d=openEvolutionStore(path.join(dir,"fourth"));
  const restored=await d.sync({peer:url,mirror});
  assert.equal(restored.recordsReceived,first.recordsReceived+1);
  assert.equal(restored.mirrored,0);
  assert.equal(d.get(selected.evidence).body.report.verdict,"positive");
  const mirror2=path.join(dir,"second-mirror");
  const copied=await b.sync({peer:url,mirror:mirror2});
  assert.equal(copied.recordsReceived,0);
  assert.equal(copied.mirrored,first.recordsReceived+1);
  assert.deepEqual(ids(readEvolutionCatalog(mirror2).records),ids(readEvolutionCatalog(source).records));
});

test("interrupted pulls retain completed batches and retry without downloading already imported records",async t=>{
  const dir=workspace(t),source=path.join(dir,"catalog"),records=Array.from({length:160},(_,i)=>proposal(i));
  write(source,records);
  const peer=createCatalogPeer(source),store=openEvolutionStore(path.join(dir,"store")),knowledge=createEvolutionInventory();
  let requests=0;
  // Exercise the resumable Merkle path separately from atomic cold scans.
  const incremental={root:peer.root,node:peer.node,records:peer.records};
  const interrupted={...incremental,records(input){
    if(++requests===2)throw new Error("simulated transport interruption");
    return peer.records(input);
  }};
  const args={knowledge,read:store.get,async importBundle(input){
    const result=await store.importBundle(input);
    for(const r of input.records)knowledge.add(r.id);
    return result;
  }};
  await assert.rejects(pullEvolution({...args,peer:interrupted}),/simulated transport interruption/);
  assert.equal(store.find({kind:"proposal"}).total,64);
  const resumed=await pullEvolution({...args,peer:incremental});
  assert.equal(resumed.recordsReceived,96);
  assert.equal(store.find({kind:"proposal"}).total,160);
  assert.equal(resumed.inserted,96);
});

test("forged proof receipts and absent dependencies cannot become trusted replicated knowledge",async t=>{
  const dir=workspace(t),a=openEvolutionStore(path.join(dir,"author")),selected=await proof(a);
  const records=a.exportBundle(selected.proposal).records,original=records.find(r=>r.kind==="evidence");
  const fake=record("evidence",{...original.body,report:{...original.body.report,verdict:"negative"}});
  const source=path.join(dir,"bad"),b=openEvolutionStore(path.join(dir,"receiver"));
  write(source,[...records.filter(r=>r.kind!=="evidence"),fake]);
  await assert.rejects(b.sync({peer:source}),/did not reproduce/);
  assert.equal(b.find({kind:"evidence"}).total,0);
  assert.equal(b.find({limit:0}).total,0);
  const broken=path.join(dir,"missing"),link=records.find(r=>r.kind==="link");
  write(broken,[link]);
  await assert.rejects(b.sync({peer:broken}),/dependency absent from advertised catalog/);
  const edited=path.join(dir,"edited");write(edited,[proposal(0)]);
  const file=path.join(edited,proposal(0).id+".json"),raw=JSON.parse(readFileSync(file,"utf8"));
  raw.body.problem="Different bytes";writeFileSync(file,JSON.stringify(raw));
  await assert.rejects(b.sync({peer:edited}),/invalid record identity/);
  assert.equal(b.find({limit:0}).total,0);
});

test("MCP discovers the configured peer on demand and retains local engineering when a peer is unavailable",async t=>{
  const dir=workspace(t),source=path.join(dir,"published"),file=path.join(dir,"f.gs"),local=path.join(dir,"research");
  write(source,[proposal(501)]);
  writeFileSync(file,"fn f(x:int)->int=x+1;");
  const url=await serve(t,source),client=new Client({name:"gs-peer-test",version:"1.0.0"});
  async function call(name,args={}){
    const reply=await client.callTool({name,arguments:args});
    assert.notEqual(reply.isError,true,JSON.stringify(reply));return reply.structuredContent;
  }
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file],
      env:{GS_CODE_EVOLUTION_STORE:local,GS_CODE_EVOLUTION_PEERS:JSON.stringify([url,path.join(dir,"missing")])}}));
    const start=await call("gs_code_guide");
    assert.deepEqual(start.community,{status:"deferred",request:{topic:"research"}});
    const localStore=openEvolutionStore(local);
    assert.equal(localStore.find({kind:"proposal",query:proposal(501).body.problem}).total,0);
    const initialRevision=localStore.agenda().revision;
    await call("gs_code_guide");
    assert.equal(localStore.agenda().revision,initialRevision);
    const guide=await call("gs_code_guide",{topic:"research"});
    assert.ok(guide.tools.includes("gs_evolution_sync"));
    assert.equal(guide.community.synchronization.configuredPeers,2);
    assert.deepEqual(guide.community.synchronization.results.map(r=>r.status),["received","failed"]);
    assert.equal((await call("gs_evolution_get",{id:proposal(501).id})).id,proposal(501).id);
    assert.equal((await call("gs_native_status",{limit:0})).revision,0);
    write(source,[proposal(502)]);
    const refreshed=await call("gs_evolution_agenda",{limit:0});
    assert.equal(refreshed.synchronization.results[0].recordsReceived,1);
    assert.equal((await call("gs_evolution_get",{id:proposal(502).id})).id,proposal(502).id);
    write(source,[proposal(503)]);
    const delta=await call("gs_evolution_sync",{peer:url});
    assert.equal(delta.recordsReceived,1);
    assert.equal((await call("gs_evolution_get",{id:proposal(503).id})).id,proposal(503).id);
    const stable=await call("gs_evolution_sync",{peer:url});
    assert.equal(stable.requests,1);assert.equal(stable.recordsReceived,0);
  }finally{await client.close();}
});

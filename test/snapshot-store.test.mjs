import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync,statSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {createSnapshot,digest,canonical,hashObject} from "../src/snapshot.mjs";
import {engine} from "../src/graph.mjs";
import {createAgentIndex} from "../src/agent-session.mjs";
import {createAgentSession} from "../src/agent-session.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {snapshotLookupFields,recordKeys,collectionAt} from "../src/snapshot-access.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
const fixture=fileURLToPath(new URL("../examples/http-wallet/",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const wallet=fileURLToPath(new URL("../examples/wallet/gs-code.json",import.meta.url));
const plain=x=>JSON.parse(JSON.stringify(canonical(x)));
function temp(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-snapshot-store-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
test("durable block snapshots preserve graph and source identity, lookup order and old revisions",t=>{
  const dir=temp(t);
  cpSync(fixture,dir,{recursive:true});
  const manifest=path.join(dir,"gs-code.json"),file=path.join(dir,"snapshot.db");
  const before=engine.captureManifest(manifest),resident=createAgentIndex(before);
  let store=openSnapshotStore(file);
  try{
    const saved=store.save(before);
    assert.ok(saved.newObjects>0);
    assert.equal(store.save(before).reusedSnapshot,true);
    assert.equal(store.stats().snapshots,1);
    assert.equal(statSync(file).mode&0o077,0);
    store.close();store=openSnapshotStore(file);
    const view=store.open(saved.snapshot),disk=createAgentIndex({access:view});
    assert.equal(store.stats().objectsRead,1);
    assert.deepEqual(plain(view.materialize()),plain(before.graph));
    assert.ok(Object.isFrozen(view.materialize().nodes[0]));
    assert.deepEqual(view.sources(),before.sources);
    assert.equal(store.verify(saved.snapshot).status,"verified");
    for(const [collection,fields] of Object.entries(snapshotLookupFields)){
      const records=collectionAt(before.graph,collection)??[];
      for(const field of fields){
        const keys=new Set(records.flatMap(r=>recordKeys(collection,field,r)));
        for(const key of keys)
          assert.deepEqual(plain(view.select(collection,field,key)),plain(records.filter(r=>recordKeys(collection,field,r).includes(key))));
        assert.deepEqual(view.select(collection,field,"__absent_test_key__"),[]);
      }
    }
    const found=resident.find({query:"balance",context:{depth:4,limit:30}});
    assert.deepEqual(disk.find({query:"balance",context:{depth:4,limit:30}}),found);
    assert.deepEqual(disk.find({query:"bal",match:"prefix"}),resident.find({query:"bal",match:"prefix"}));
    const port=found.contexts[0].valuePorts.items[0];
    assert.deepEqual(disk.trace({port:port.id,direction:"forward"}),resident.trace({port:port.id,direction:"forward"}));
    assert.deepEqual(disk.trace({port:port.id,direction:"backward"}),resident.trace({port:port.id,direction:"backward"}));
    const result=view.select("nodes","id",found.items[0].id);
    result[0].name="mutated";
    assert.equal(view.select("nodes","id",found.items[0].id)[0].name,"balance");
    const ledger=path.join(dir,"backend/ledger.py");
    writeFileSync(ledger,readFileSync(ledger,"utf8").replace("100 - 30","100 + 30"));
    const next=engine.captureManifest(manifest),changed=store.save(next);
    assert.notEqual(changed.snapshot,saved.snapshot);
    assert.ok(changed.reusedObjects>0);
    assert.equal(store.list().length,2);
    assert.deepEqual(plain(store.open(changed.snapshot).materialize()),plain(next.graph));
    assert.deepEqual(view.sources(),before.sources);
    const wrong=new Map(before.sources);wrong.set(found.items[0].file,"wrong");
    assert.throws(()=>store.save({graph:before.graph,sources:wrong}),/source mismatch/);
    assert.equal(store.list().length,2);
  }finally{store.close();}
});

test("large exact queries read bounded block data, not the whole graph",t=>{
  const n=12000,source="let x=0;",sourceHash=digest(source),file="a.ts";
  const nodes=Array.from({length:n},(_,i)=>({id:"n"+String(i).padStart(6,"0"),category:"function",name:"f"+i,file,start:0,end:8,line:1,column:1,endLine:1,endColumn:9}));
  const evidence=[{file,start:0,end:1,line:1,column:1}];
  const edges=nodes.slice(1).map((v,i)=>({from:nodes[i].id,to:v.id,kind:"calls",certainty:"static-observation",evidence}));
  const graph=createSnapshot({schema:"gs-code/graph-v1",producer:{id:"fixture",version:"1"},capabilities:[],
    inputs:[{file,hash:sourceHash,kind:"source"}],nodes,edges,effects:[],boundaries:[],diagnostics:[]});
  const db=path.join(temp(t),"large.db");
  let store=openSnapshotStore(db,{cacheBytes:65536});
  const saved=store.save({graph,sources:new Map([[file,source]])});
  store.close();store=openSnapshotStore(db,{cacheBytes:65536});
  try{
    const view=store.open(saved.snapshot),index=createAgentIndex({access:view});
    const result=index.find({query:"f6050",context:{depth:1,limit:2}});
    assert.equal(result.total,1);
    assert.equal(result.contexts[0].dependencies.items[0].node.name,"f6051");
    assert.equal(result.contexts[0].dependents.items[0].node.name,"f6049");
    const stats=store.stats();
    assert.ok(stats.objectsRead<stats.objects/3,JSON.stringify(stats));
    assert.ok(stats.cachedBytes<=65536);
    assert.ok(stats.storedBytes<stats.rawBytes);
    assert.equal(hashObject(view.materialize()),hashObject(graph));
  }finally{store.close();}
});

test("snapshot read detects damaged compressed object and incomplete captures are not published",t=>{
  const db=path.join(temp(t),"broken.db"),captured=engine.captureManifest(wallet);
  let store=openSnapshotStore(db),saved;
  try{
    assert.throws(()=>store.save({graph:captured.graph,sources:new Map()}),/incomplete/);
    assert.equal(store.list().length,0);
    saved=store.save(captured);
  }finally{store.close();}
  const raw=new DatabaseSync(db);
  try{raw.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(Buffer.from("broken"),saved.directory);}
  finally{raw.close();}
  store=openSnapshotStore(db);
  try{assert.throws(()=>store.open(saved.snapshot),/decompression failed|fingerprint mismatch/);}
  finally{store.close();}
});

test("persistent agent restores prior pinned sources without compiler invocation",t=>{
  const dir=temp(t);
  cpSync(fixture,dir,{recursive:true});
  const manifest=path.join(dir,"gs-code.json"),db=path.join(dir,"agent.db"),ledger=path.join(dir,"backend/ledger.py");
  let store=openSnapshotStore(db);
  try{
    const initial=createAgentSession({engine,manifest,snapshotStore:store});
    const snapshot=initial.status().current.snapshot;
    const before=initial.find({query:"balance",context:{count:1}});
    store.close();store=openSnapshotStore(db);
    writeFileSync(ledger,readFileSync(ledger,"utf8").replace("100 - 30","100 + 30"));
    const noCompiler={captureManifest(){throw Error("unexpected compilation");}};
    const restored=createAgentSession({engine:noCompiler,manifest,snapshotStore:store,resumeSnapshot:snapshot});
    assert.equal(restored.status().analysisRuns,0);
    assert.deepEqual(restored.find({query:"balance",context:{count:1}}),before);
    const session=createAgentSession({engine,manifest,snapshotStore:store,resumeSnapshot:snapshot});
    const changed=session.refresh({expectedCurrent:snapshot});
    assert.equal(changed.baseline.snapshot,snapshot);
    assert.notEqual(changed.current.snapshot,snapshot);
    assert.ok(changed.review.changed);
    assert.equal(store.list().length,2);
    assert.deepEqual(session.find({snapshot,query:"balance",context:{count:1}}),before);
  }finally{store.close();}
});

test("standard MCP transport reopens a persistent graph across independent processes",async t=>{
  const dir=temp(t),db=path.join(dir,"mcp.db");
  async function run(resume){
    const client=new Client({name:"gs-snapshot-test",version:"1"});
    try{
      await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--manifest",wallet,"--snapshot-store",db,...(resume?["--snapshot",resume]:[])]}));
      const call=async(name,args={})=>{
        const r=await client.callTool({name,arguments:args});
        assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
      };
      const status=await call("gs_status"),found=await call("gs_find",{query:"transfer",context:{count:1}});
      return {status,found};
    }finally{await client.close();}
  }
  const first=await run(),next=await run(first.status.current.snapshot);
  assert.equal(first.status.analysisRuns,1);
  assert.equal(next.status.analysisRuns,0);
  assert.equal(next.status.storage.mode,"persistent");
  assert.deepEqual(next.found,first.found);
});

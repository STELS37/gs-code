import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,cpSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {engine} from "../src/graph.mjs";
import {createAgentIndex} from "../src/agent-session.mjs";
import {createAgentSession} from "../src/agent-session.mjs";
import {assertSnapshot,canonical,hashObject} from "../src/snapshot.mjs";
import {fragmentIdentity,fragmentCollections,partitionFragmentGraph,fragmentBindings} from "../src/fragment-snapshot.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {collectionAt,snapshotLookupFields,recordKeys} from "../src/snapshot-store.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
const wallet=fileURLToPath(new URL("../examples/wallet/",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const plain=x=>JSON.parse(JSON.stringify(canonical(x)));
function temp(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-fragment-test-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
const put=(root,name,text)=>writeFileSync(path.join(root,name),text);
function setup(root,files,options={}){
  put(root,"gs-code.json",JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
  put(root,"tsconfig.json",JSON.stringify({compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},...options,files}));
  return path.join(root,"gs-code.json");
}
const open=(store,manifest)=>engine.createCaptureSession({identity:"fragment",immutableSnapshots:true,snapshotStore:store}).captureAccess(manifest);
function capture(db,manifest){
  const store=openSnapshotStore(db);
  try{
    const result=open(store,manifest);
    return {snapshot:result.access.snapshotHash,analysis:result.analysis,stats:store.stats()};
  }finally{store.close();}
}
function checkParity(store,manifest,snapshot){
  const cold=engine.captureManifest(manifest,{identity:"fragment"}),view=store.open(snapshot);
  assert.equal(cold.graph.snapshotHash,snapshot);
  assert.deepEqual(plain(view.materialize()),plain(cold.graph));
  assert.deepEqual(view.sources(),cold.sources);
  assert.equal(store.verify(snapshot).status,"verified");
  assertSnapshot(structuredClone(cold.graph));
  const legacy=engine.captureManifest(manifest);
  const {snapshotHash:ignore,snapshotIdentity:scheme,fragmentOrder,...body}=cold.graph;
  const {snapshotHash:oldHash,...old}=legacy.graph;
  assert.deepEqual(plain(body),plain(old));
  return {view,cold};
}
test("file-owned root preserves complete graph, exact query and source parity",t=>{
  const dir=temp(t);cpSync(wallet,dir,{recursive:true});
  const m=path.join(dir,"gs-code.json"),db=path.join(dir,"snapshots.db"),initial=capture(db,m);
  const store=openSnapshotStore(db);
  try{
    const {view,cold}=checkParity(store,m,initial.snapshot);
    assert.equal(view.identity,"fragment");assert.equal(view.summary.snapshotIdentity,fragmentIdentity);
    assert.ok(view.fragment("view.ts").bindingHash);assert.equal(view.fragment("missing.ts"),undefined);
    for(const [name,fields] of Object.entries(snapshotLookupFields)){
      const records=collectionAt(cold.graph,name)??[];
      for(const field of fields){
        const keys=[...new Set(records.flatMap(r=>recordKeys(name,field,r)))];
        for(const key of keys)assert.deepEqual(plain(view.select(name,field,key)),plain(records.filter(r=>recordKeys(name,field,r).includes(key))));
      }
    }
    const resident=createAgentIndex(cold),disk=createAgentIndex({access:view});
    const query={query:"transfer",context:{count:1,depth:3,limit:20}};
    assert.deepEqual(disk.find(query),resident.find(query));
    assert.deepEqual(disk.find({query:"trans",match:"prefix"}),resident.find({query:"trans",match:"prefix"}));
    const found=resident.find(query),port=found.contexts[0].valuePorts.items[0].id;
    assert.deepEqual(disk.trace({port,direction:"forward"}),resident.trace({port,direction:"forward"}));
    const mutable=structuredClone(cold.graph);mutable.nodes[0].name="tampered";
    assert.throws(()=>assertSnapshot(mutable),/fingerprint mismatch/);
    const reordered=structuredClone(cold.graph);reordered.nodes.reverse();
    assert.throws(()=>assertSnapshot(reordered),/noncanonical/);
    assert.equal(store.save(cold).reusedSnapshot,true);
  }finally{store.close();}
});
test("independent edited captures publish retained fragment references without reading old record blocks",t=>{
  const dir=temp(t),db=path.join(dir,"snapshots.db"),m=setup(dir,["value.ts","barrel.ts","consumer.ts","stable.ts","caller.ts","http.ts"]);
  put(dir,"value.ts",'export const seed=1n; export function f(){return seed;}');
  put(dir,"barrel.ts",'export {f} from "./value";');
  put(dir,"consumer.ts",'import {f} from "./barrel"; export const result=f();');
  put(dir,"stable.ts",'export function stable(x:bigint){const a={x};return a.x+1n;}');
  put(dir,"caller.ts",'import {stable} from "./stable";export function call(x:bigint){return stable(x);}');
  put(dir,"http.ts",'export async function load(){const r=await fetch("/api");return await r.json() as {amount:number};}');
  const initial=capture(db,m),hit=capture(db,m);
  assert.equal(hit.snapshot,initial.snapshot);assert.equal(hit.analysis.analyzed,0);assert.equal(hit.stats.objectsRead,1);
  put(dir,"value.ts",'export const seed="ready" as const;export function f(){return seed;}');
  const changed=capture(db,m),storage=changed.analysis.persistentSnapshot;
  assert.equal(changed.stats.objectsRead,2);assert.equal(storage.reusedFragments,3);assert.equal(storage.writtenFragments,3);
  assert.ok(storage.referenceRecords>0);assert.ok(storage.hashedRecords<storage.records);
  let store=openSnapshotStore(db);
  try{
    const {cold}=checkParity(store,m,changed.snapshot);
    assert.match(cold.graph.nodes.find(n=>n.name==="result").type,/ready/);
    assert.ok(cold.graph.interfaces.facts[0].responsePort);
    assert.equal(store.open(initial.snapshot).identity,"fragment");
  }finally{store.close();}
  put(dir,"caller.ts",'import {stable} from "./stable";export function call(x:bigint){return stable(x)+2n;}');
  const next=capture(db,m);
  assert.equal(next.stats.objectsRead,2);assert.equal(next.analysis.persistentSnapshot.reusedFragments,5);
  store=openSnapshotStore(db);try{checkParity(store,m,next.snapshot);}finally{store.close();}
});
test("file membership and shared declarations invalidate affected fragment domain",t=>{
  const dir=temp(t),db=path.join(dir,"snapshots.db"),m=setup(dir,["shared.d.ts","a.ts","b.ts"]);
  put(dir,"shared.d.ts","declare const gsSharedValue:number;");
  put(dir,"a.ts","export const a=gsSharedValue;");
  put(dir,"b.ts","export const b=1;");
  capture(db,m);
  put(dir,"shared.d.ts","declare const gsSharedValue:string;");
  const changed=capture(db,m);
  assert.equal(changed.analysis.persistentSnapshot.reusedFragments,0);
  assert.equal(changed.analysis.providerDetails[0].reusedSemanticFiles,0);
  put(dir,"c.ts","export const c=3;");
  setup(dir,["shared.d.ts","a.ts","b.ts","c.ts"]);
  const inserted=capture(db,m);
  assert.equal(inserted.analysis.persistentSnapshot.writtenFragments,3);
  const store=openSnapshotStore(db);try{checkParity(store,m,inserted.snapshot);}finally{store.close();}
});
test("retained reference boundary cannot be admitted with changed bindings or missing external endpoint",t=>{
  const dir=temp(t),m=setup(dir,["a.ts","b.ts"]);
  put(dir,"a.ts","export function f(n:number){return n+1;}");
  put(dir,"b.ts",'import {f} from "./a";export function g(n:number){return f(n);}');
  const store=openSnapshotStore(":memory:");
  try{
    const initial=open(store,m),old=initial.access,full=old.materialize(),partition=partitionFragmentGraph(full);
    const a=partition.fragments.find(f=>f.file==="a.ts"),b=partition.fragments.find(f=>f.file==="b.ts");
    const bindings=fragmentBindings(b.records);
    const entries=partition.fragments.map(f=>f.file==="b.ts"?{file:f.file,reference:old.fragment(f.file),
      bindings:{nodes:bindings.nodes,ports:bindings.ports}}:f);
    const corrupt=structuredClone(entries[0].records??a.records);
    const missing=new Set(corrupt.nodes.filter(n=>n.category!=="file").map(n=>n.id));
    corrupt.nodes=corrupt.nodes.filter(n=>!missing.has(n.id));
    for(const name of ["edges","effects","boundaries","flow.ports","flow.edges","flow.boundaries"])corrupt[name]=[];
    const broken=entries.map(f=>f.file==="a.ts"?{file:f.file,records:corrupt}:f);
    assert.throws(()=>store.saveFragments({header:partition.header,fragments:broken,sources:old.sources()}),/dangling fragment reference boundary/);
    const forged=entries.map(f=>f.reference?{...f,bindings:{...f.bindings,nodes:[]}}:f);
    assert.throws(()=>store.saveFragments({header:partition.header,fragments:forged,sources:old.sources()}),/invalid retained fragment binding/);
    assert.equal(store.stats().snapshots,1);
  }finally{store.close();}
});
test("MCP fragment refresh defers materialization when requested and retains exact review semantics",async t=>{
  const dir=temp(t);cpSync(wallet,dir,{recursive:true});
  const m=path.join(dir,"gs-code.json"),db=path.join(dir,"snapshots.db"),store=openSnapshotStore(db);
  let first;
  try{
    const session=createAgentSession({engine,manifest:m,snapshotStore:store,identity:"fragment"});
    first=session.status().current.snapshot;
  }finally{store.close();}
  const client=new Client({name:"gs-fragment-test",version:"1"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--manifest",m,"--snapshot-store",db,"--snapshot",first]}));
    const call=async(name,args={})=>{
      const r=await client.callTool({name,arguments:args});
      assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
    };
    assert.equal((await call("gs_status")).analysisRuns,0);
    put(dir,"view.ts",readFileSync(path.join(dir,"view.ts"),"utf8")+"\nexport const changed=1;");
    const result=await call("gs_refresh",{expectedCurrent:first,review:false});
    assert.equal(result.review.status,"deferred");assert.equal(result.review.changed,true);
    assert.equal(result.lastAnalysis.persistentSnapshot.reusedFragments,2);
    const review=await call("gs_review",{expectedCurrent:result.current.snapshot,expectedBaseline:first});
    assert.equal(review.changed,true);assert.ok(review.counts.addedNodes>0);
    assert.equal(result.current.snapshot,engine.captureManifest(m,{identity:"fragment"}).graph.snapshotHash);
  }finally{await client.close();}
});

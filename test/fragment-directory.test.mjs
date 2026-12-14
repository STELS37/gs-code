import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {engine} from "../src/graph.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {compare,compareAccess} from "../src/change.mjs";
import {createSnapshot,digest,jsonChunks,snapshotRecordBlocks} from "../src/snapshot.mjs";
import {partitionFragmentGraph,fragmentRecordKey} from "../src/fragment-snapshot.mjs";

function fixture(t,files){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-fragment-pages-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const m=path.join(dir,"gs-code.json"),db=path.join(dir,"snapshots.db");
  const put=(file,text)=>writeFileSync(path.join(dir,file),text);
  put("gs-code.json",JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
  put("tsconfig.json",JSON.stringify({compilerOptions:{target:"ES2022",strict:true,module:"ESNext",moduleResolution:"Bundler",types:[]},files:Object.keys(files)}));
  for(const [file,text] of Object.entries(files))put(file,text);
  return {dir,m,db,put};
}
const capture=store=>engine.createCaptureSession({identity:"fragment",immutableSnapshots:true,snapshotStore:store});
const manyFiles=()=>Object.fromEntries(Array.from({length:48},(_,i)=>["f"+String(i).padStart(2,"0")+".ts",
  "export function f"+i+"(n:number){const v=n+"+i+";return v*2;}"]));
function readObject(db,hash){
  const row=db.prepare("SELECT data FROM gs_snapshot_objects WHERE hash=?").get(hash);
  return JSON.parse(inflateRawSync(row.data).toString("utf8"));
}
function rootDirectory(db,snapshot){
  return readObject(db,db.prepare("SELECT directory FROM gs_snapshot_roots WHERE snapshot=?").get(snapshot).directory);
}
test("large fragment catalogs retain unchanged pages, routes and source objects",t=>{
  const {m,db,put}=fixture(t,manyFiles());
  const store=openSnapshotStore(db,{sharedViews:true,cacheBytes:0});
  try{
    const session=capture(store),initial=session.captureAccess(m),first=store.stats();
    assert.equal(initial.analysis.persistentSnapshot.directoryPagesEncoded,3);
    assert.equal(initial.analysis.persistentSnapshot.encodedSources,48);
    assert.equal(initial.analysis.persistentSnapshot.topologyObjectsWritten,48);
    put("f20.ts","export function f20(n:number){const v=n+21;return v*2;}");
    const edited=session.captureAccess(m),storage=edited.analysis.persistentSnapshot,next=store.stats();
    assert.equal(storage.reusedSources,47);assert.equal(storage.encodedSources,1);
    assert.equal(storage.topologyObjectsWritten,0);assert.equal(storage.topologyObjectsReused,48);
    assert.equal(storage.boundaryRoutingObjectsWritten,0);assert.equal(storage.boundaryRoutingObjectsReused,1);
    assert.equal(storage.directoryPagesReused,2);assert.equal(storage.directoryPagesEncoded,1);
    assert.equal(next.fragmentRouteHits-first.fragmentRouteHits,32);
    assert.equal(next.directoryObjectsRead-first.directoryObjectsRead,2);
    assert.equal(next.objectsRead-first.objectsRead,2);
    assert.ok(storage.directoryRawBytesWritten<initial.analysis.persistentSnapshot.directoryRawBytesWritten/2);
    assert.equal(initial.access.source("f20.ts"),manyFiles()["f20.ts"]);
    assert.match(edited.access.source("f20.ts"),/n\+21/);
    const beforeReview=store.stats();
    const unchanged=compareAccess(initial.access,initial.access);
    assert.equal(unchanged.before,unchanged.after);
    assert.equal(store.stats().objectsRead,beforeReview.objectsRead);
    const review=compareAccess(initial.access,edited.access),afterReview=store.stats();
    assert.equal(afterReview.impactTopologyBuilds-beforeReview.impactTopologyBuilds,1);
    assert.equal(afterReview.impactTopologyHits-beforeReview.impactTopologyHits,1);
    assert.equal(afterReview.impactAdjacencyBuilds-beforeReview.impactAdjacencyBuilds,1);
    assert.deepEqual(review.graphAffectedFiles,["f20.ts"]);
    assert.equal(afterReview.materializationBuilds,0);
    const cold=engine.captureManifest(m,{identity:"fragment"}).graph;
    assert.equal(edited.access.snapshotHash,cold.snapshotHash);
    assert.deepEqual(review,compare(initial.access.materialize(),cold));
    assert.deepEqual(unchanged,compare(initial.access.materialize(),initial.access.materialize()));
    assert.equal(store.verify(edited.access.snapshotHash).status,"verified");
    const broken=partitionFragmentGraph(cold),bad=new Map(edited.access.sources());
    bad.set("f00.ts","different");
    assert.throws(()=>store.saveFragments({...broken,sources:bad,previous:edited.access}),/captured source mismatch/);
  }finally{store.close();}
});
test("legacy inline large directories remain readable and migrate on a new root",t=>{
  const {m,db,put}=fixture(t,manyFiles());
  let store=openSnapshotStore(db),snapshot;
  try{snapshot=capture(store).captureAccess(m).access.snapshotHash;}finally{store.close();}
  const sql=new DatabaseSync(db);
  try{
    const directory=rootDirectory(sql,snapshot),pages=directory.pages.map(p=>readObject(sql,p.hash));
    const {pages:discard,boundaryRouting:discardRouting,...header}=directory;
    const old={...header,schema:"gs-code/snapshot-fragment-directory-v1",fragments:pages.flatMap(p=>p.fragments.map(({impactTopology,...descriptor})=>descriptor)),
      sources:pages.flatMap(p=>p.sources).sort((a,b)=>a.file.localeCompare(b.file))};
    const raw=Buffer.from([...jsonChunks(old)].join(""),"utf8"),hash=digest(raw);
    sql.prepare("INSERT INTO gs_snapshot_objects VALUES (?,?,?)").run(hash,raw.length,deflateRawSync(raw,{level:3}));
    sql.prepare("UPDATE gs_snapshot_roots SET directory=? WHERE snapshot=?").run(hash,snapshot);
  }finally{sql.close();}
  store=openSnapshotStore(db);
  try{
    const legacy=store.open(snapshot);
    assert.equal(legacy.materialize().snapshotHash,snapshot);
    put("f20.ts","export function f20(n:number){const v=n+100;return v*2;}");
    const edited=capture(store).captureAccess(m);
    assert.equal(edited.analysis.persistentSnapshot.reusedSources,47);
    assert.equal(edited.analysis.persistentSnapshot.directoryPagesEncoded,3);
    assert.equal(edited.access.snapshotHash,engine.captureManifest(m,{identity:"fragment"}).graph.snapshotHash);
    assert.equal(store.verify(snapshot).status,"verified");
    assert.deepEqual(compareAccess(legacy,edited.access),compare(legacy.materialize(),edited.access.materialize()));
    assert.ok(store.stats().impactLegacyBuilds>=1);
  }finally{store.close();}
});
test("corrupted directory page cannot be admitted after reopening the store",t=>{
  const {m,db}=fixture(t,manyFiles());
  let store=openSnapshotStore(db),snapshot;
  try{snapshot=capture(store).captureAccess(m).access.snapshotHash;}finally{store.close();}
  const sql=new DatabaseSync(db);
  try{
    const directory=rootDirectory(sql,snapshot);
    sql.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(Buffer.from("broken"),directory.pages[1].hash);
  }finally{sql.close();}
  store=openSnapshotStore(db,{cacheBytes:0});
  try{assert.throws(()=>store.open(snapshot),/decompression failed|fingerprint mismatch/);}
  finally{store.close();}
});
test("incremental review preserves common flow edges when evidence is added or removed in a second file",t=>{
  const {m}=fixture(t,{"a.ts":"export function f(n:number){const x=n+1;return x;}","b.ts":"export const b=2;"});
  const cold=engine.captureManifest(m,{identity:"fragment"});
  const at=file=>{
    const n=cold.graph.nodes.find(n=>n.id==="file:"+file);
    const {start,end,line,column,endLine,endColumn}=n;
    return {file,start,end,line,column,endLine,endColumn};
  };
  // Cross-file evidence may address only lexical ports, not the private
  // expression ports of another fragment. Construct a valid common edge.
  const ports=cold.graph.flow.ports.filter(p=>p.file==="a.ts"&&["parameter","return","storage"].includes(p.kind));
  assert.ok(ports.length>=2);
  const from=ports[0].id,to=ports[1].id,key=e=>JSON.stringify([e.from,e.kind,e.to]);
  const edge=cold.graph.flow.edges.find(e=>e.from===from&&e.to===to)??
    {from,to,kind:"value",certainty:"candidate",evidence:[at("a.ts")]};
  const {snapshotHash:discard,...body}=cold.graph;
  const edges=[...new Map([...body.flow.edges,edge].map(e=>[key(e),e])).values()]
    .sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:0);
  const g=createSnapshot({...body,flow:{...body.flow,edges}},{identity:"fragment"});
  const extra=createSnapshot({...body,flow:{...body.flow,edges:edges.map(e=>e===edge?
    {...e,evidence:[...e.evidence,at("b.ts")]}:e)}},{identity:"fragment"});
  const store=openSnapshotStore(":memory:",{sharedViews:true,cacheBytes:0});
  try{
    const a=store.open(store.save({graph:g,sources:cold.sources}).snapshot),b=store.open(store.save({graph:extra,sources:cold.sources}).snapshot);
    for(const [before,after,old,next] of [[a,b,g,extra],[b,a,extra,g],[a,a,g,g]]){
      const actual=compareAccess(before,after),expected=compare(old,next);
      assert.deepEqual(actual,expected);
      assert.equal(actual.valueFlow.addedEdges.length,0);
      assert.equal(actual.valueFlow.removedEdges.length,0);
    }
    assert.equal(store.stats().materializationBuilds,0);
  }finally{store.close();}
});
test("incremental review matches full comparison across call, import, membership and diagnostic changes",t=>{
  const {m,db,dir,put}=fixture(t,{
    "state.ts":"export let value=1;export function set(n:number){value=n;}",
    "caller.ts":'import {value,set} from "./state"; export function caller(n:number){set(n);return value;}',
    "other.ts":"export function other(n:number){return n*2;}"
  });
  const store=openSnapshotStore(db,{sharedViews:true,cacheBytes:0});
  try{
    const session=capture(store);
    let before=session.captureAccess(m).access,old=engine.captureManifest(m,{identity:"fragment"}).graph;
    const edits=[
      ()=>put("caller.ts",'import {value,set} from "./state"; export function caller(n:number){set(n+2);return value+1;}'),
      ()=>put("state.ts",'export let value="yes"; export function set(n:string){value=n;}'),
      ()=>put("caller.ts",'import {other} from "./other"; export function caller(n:number){return other(n);}'),
      ()=>{const config=JSON.parse(readFileSync(path.join(dir,"tsconfig.json"),"utf8"));config.files.push("added.ts");put("added.ts",'import {caller} from "./caller";export const added=caller(10);');put("tsconfig.json",JSON.stringify(config));},
      ()=>{const config=JSON.parse(readFileSync(path.join(dir,"tsconfig.json"),"utf8"));config.files=config.files.filter(f=>f!=="added.ts");put("tsconfig.json",JSON.stringify(config));rmSync(path.join(dir,"added.ts"));}
    ];
    for(const edit of edits){
      edit();
      const after=session.captureAccess(m).access,next=engine.captureManifest(m,{identity:"fragment"}).graph;
      assert.equal(after.snapshotHash,next.snapshotHash);
      assert.deepEqual(compareAccess(before,after),compare(old,next));
      assert.deepEqual(compareAccess(after,before),compare(next,old));
      before=after;old=next;
    }
    assert.equal(store.stats().materializationBuilds,0);
  }finally{store.close();}
});

test("impact topology is independently verified and damaged objects fail review after restart",t=>{
  const {m,db,put}=fixture(t,{"a.ts":"export const value=1;","b.ts":"export const other=2;"});
  let store=openSnapshotStore(db),before,after;
  try{
    const session=capture(store);before=session.captureAccess(m).access.snapshotHash;
    put("a.ts","export const value=3;");
    after=session.captureAccess(m).access.snapshotHash;
    assert.equal(store.verify(after).status,"verified");
  }finally{store.close();}
  const sql=new DatabaseSync(db);
  try{
    const f=rootDirectory(sql,before).fragments.find(f=>f.file==="a.ts");
    assert.ok(f.impactTopology);
    sql.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(Buffer.from("damaged topology"),f.impactTopology);
  }finally{sql.close();}
  store=openSnapshotStore(db,{cacheBytes:0});
  try{
    const a=store.open(before),b=store.open(after);
    assert.throws(()=>compareAccess(a,b),/decompression failed|fingerprint mismatch/);
    assert.throws(()=>store.verify(before),/decompression failed|fingerprint mismatch/);
  }finally{store.close();}
});

test("duplicate semantic effects in common blocks do not become false declaration-impact changes",t=>{
  const {m}=fixture(t,{"a.ts":"export const value=1;"+" ".repeat(1500)});
  const cold=engine.captureManifest(m,{identity:"fragment"}),g=cold.graph,owner=g.nodes.find(n=>n.name==="value").id;
  const key=r=>fragmentRecordKey("effects",r);
  const effects=Array.from({length:800},(_,i)=>({owner,kind:"test-observation",detail:"same-fact",
    file:"a.ts",start:i,end:i+1,line:1,column:i+1,endLine:1,endColumn:i+2}))
    .sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:0);
  const blocks=[...snapshotRecordBlocks(effects)];
  assert.ok(blocks.length>1);
  const {snapshotHash:discard,...body}=g;
  const before=createSnapshot({...body,effects},{identity:"fragment"});
  const after=createSnapshot({...body,effects:effects.slice(0,-1)},{identity:"fragment"});
  const store=openSnapshotStore(":memory:",{cacheBytes:0});
  try{
    const a=store.open(store.save({graph:before,sources:cold.sources}).snapshot),
      b=store.open(store.save({graph:after,sources:cold.sources}).snapshot);
    const report=compareAccess(a,b);
    assert.deepEqual(report,compare(before,after));
    assert.deepEqual(report.declarationImpact.before,[]);
    assert.deepEqual(report.declarationImpact.after,[]);
    assert.deepEqual(compareAccess(b,a),compare(after,before));
  }finally{store.close();}
});

test("boundary ownership routes cross-file dependencies and reads legacy roots without the sidecar",t=>{
  const {m,db,put}=fixture(t,{
    "a.ts":"export function twice(n:number){return n*2;}",
    "b.ts":'import {twice} from "./a";export function wrap(n:number){return twice(n);}',
    "c.ts":'import {wrap} from "./b";export const result=wrap(4);',
    "independent.ts":"export function independent(n:number){return n+100;}"
  });
  let store=openSnapshotStore(db,{cacheBytes:0}),before,after,oldGraph,newGraph;
  try{
    const session=capture(store);
    before=session.captureAccess(m).access.snapshotHash;
    oldGraph=engine.captureManifest(m,{identity:"fragment"}).graph;
    put("a.ts","export function twice(n:number){return n*3;}");
    after=session.captureAccess(m).access.snapshotHash;
    newGraph=engine.captureManifest(m,{identity:"fragment"}).graph;
    const expected=compare(oldGraph,newGraph),a=store.open(before),b=store.open(after);
    const prior=store.stats(),valueFlow=b.reviewFlow(a),next=store.stats();
    assert.deepEqual(valueFlow,expected.valueFlow);
    assert.ok(next.flowSeedPortHints>prior.flowSeedPortHints);
    assert.ok(next.flowPortFactsReused>prior.flowPortFactsReused);
    assert.equal(next.flowOwnerSearchBlocks,prior.flowOwnerSearchBlocks);
    assert.deepEqual(compareAccess(a,b),expected);
    assert.ok(expected.valueFlow.affectedFiles.includes("c.ts"));
    assert.ok(!expected.valueFlow.affectedFiles.includes("independent.ts"));
    // Exact seed records can eliminate even the boundary-sidecar load.
    // Exercise the arbitrary external-port query separately, without
    // any trusted delta hints.
    const ports=new Map(oldGraph.flow.ports.map(p=>[p.id,p]));
    const external=oldGraph.flow.edges.flatMap(e=>[e.from,e.to].filter(id=>
      e.evidence.some(at=>at.file!==ports.get(id).file)))[0];
    assert.ok(external);
    const reached=new Set([external]);
    for(const id of reached)for(const edge of oldGraph.flow.edges)
      if(edge.from===id)reached.add(edge.to);
    const priorRoute=store.stats();
    const affected=a.reachableFlow(new Set([external]));
    const wanted=oldGraph.fragmentOrder.flatMap(file=>oldGraph.flow.ports.filter(p=>p.file===file&&reached.has(p.id))
      .map(p=>({owner:p.owner,file:p.file})));
    assert.deepEqual(affected,wanted);
    assert.ok(store.stats().boundaryRoutingReads>priorRoute.boundaryRoutingReads);
    assert.equal(store.verify(after).status,"verified");
  }finally{store.close();}
  const sql=new DatabaseSync(db);
  try{
    const directory=rootDirectory(sql,before);
    const {boundaryRouting:discard,...legacy}=directory;
    assert.ok(discard);
    const raw=Buffer.from([...jsonChunks(legacy)].join(""),"utf8"),hash=digest(raw);
    sql.prepare("INSERT OR IGNORE INTO gs_snapshot_objects VALUES (?,?,?)").run(hash,raw.length,deflateRawSync(raw,{level:3}));
    sql.prepare("UPDATE gs_snapshot_roots SET directory=? WHERE snapshot=?").run(hash,before);
  }finally{sql.close();}
  store=openSnapshotStore(db,{cacheBytes:0});
  try{
    const a=store.open(before),b=store.open(after);
    assert.deepEqual(compareAccess(a,b),compare(oldGraph,newGraph));
    assert.deepEqual(compareAccess(b,a),compare(newGraph,oldGraph));
    assert.equal(store.verify(before).status,"verified");
    assert.deepEqual(a.reachableFlow(new Set(["missing-port"])),[]);
  }finally{store.close();}
});

test("boundary owner sidecar is verified independently of semantic identity",t=>{
  const {m,db}=fixture(t,{
    "a.ts":"export function id(n:number){return n;}",
    "b.ts":'import {id} from "./a";export const value=id(1);'
  });
  let store=openSnapshotStore(db),snapshot;
  try{
    snapshot=capture(store).captureAccess(m).access.snapshotHash;
    assert.equal(store.verify(snapshot).status,"verified");
  }finally{store.close();}
  const sql=new DatabaseSync(db);
  try{
    const directory=rootDirectory(sql,snapshot);
    assert.ok(directory.boundaryRouting);
    const routes=readObject(sql,directory.boundaryRouting);
    assert.ok(routes.externalPorts.owners.length>0);
    // Change a byte in the acceleration object, not in the semantic graph.
    sql.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(Buffer.from("broken boundary"),directory.boundaryRouting);
  }finally{sql.close();}
  store=openSnapshotStore(db,{cacheBytes:0});
  try{
    const a=store.open(snapshot);
    assert.equal(a.snapshotHash,snapshot);
    assert.throws(()=>store.verify(snapshot),/decompression failed|fingerprint mismatch/);
  }finally{store.close();}
});

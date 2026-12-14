import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,cpSync,existsSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {engine} from "../src/graph.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {openSharedCapture} from "../src/shared-capture.mjs";
import {captureKey} from "../src/capture-receipt.mjs";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const wallet=fileURLToPath(new URL("../examples/wallet/",import.meta.url));
function fixture(t,files){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-shared-capture-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const m=path.join(dir,"gs-code.json");
  if(files){
    writeFileSync(m,JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
    writeFileSync(path.join(dir,"tsconfig.json"),JSON.stringify({compilerOptions:{target:"ES2022",strict:true,module:"ESNext",moduleResolution:"Bundler",types:[]},files:Object.keys(files)}));
    for(const [file,text] of Object.entries(files))writeFileSync(path.join(dir,file),text);
  }else cpSync(wallet,dir,{recursive:true});
  return {dir,m,db:path.join(dir,"snapshot.db"),socket:path.join(dir,"capture.sock")};
}
function capture(store,m){return engine.createCaptureSession({identity:"fragment",immutableSnapshots:true,snapshotStore:store});}
function parity(m,access){
  const cold=engine.captureManifest(m,{identity:"fragment"});
  assert.equal(access.snapshotHash,cold.graph.snapshotHash);
  return cold.graph;
}
async function connect(socket){
  const client=new Client({name:"gs-shared-capture-test",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--capture-connect",socket]}));
  return {client,async call(name,args={}){
    const result=await client.callTool({name,arguments:args});assert.notEqual(result.isError,true,JSON.stringify(result));return result.structuredContent;
  }};
}
test("resident fragment publication retains compiler objects and lexical layouts, not old semantic records",t=>{
  const {dir,m,db}=fixture(t,{
    "a.ts":"export function f(n:number){return n+1;}",
    "b.ts":'import {f} from "./a";export function g(n:number){return f(n);}',
    "c.ts":"export const stable=1;"
  });
  const store=openSnapshotStore(db);
  try{
    const session=capture(store,m),first=session.captureAccess(m);
    parity(m,first.access);
    writeFileSync(path.join(dir,"b.ts"),'import {f} from "./a";export function g(n:number){return f(n)+2;}');
    const next=session.captureAccess(m),stats=next.analysis.providerDetails[0];
    assert.equal(stats.parsedProjectFiles,1);assert.equal(stats.reusedProjectFiles,2);
    assert.equal(stats.parsedSyntaxTrees,1);
    assert.equal(stats.semanticMode,"dependency-fragments");
    assert.equal(next.analysis.persistentSnapshot.reusedFragments,2);
    assert.equal(stats.reusedDiagnosticFiles,stats.reusedSyntaxTrees);
    parity(m,next.access);
    // Editing the callee invalidates the dependent even with its AST reused.
    writeFileSync(path.join(dir,"a.ts"),'export function f(n:number){return String(n);}');
    const changed=session.captureAccess(m);
    assert.equal(changed.analysis.providerDetails[0].parsedProjectFiles,1);
    assert.equal(changed.analysis.persistentSnapshot.reusedFragments,1);
    parity(m,changed.access);
    // A separate compiler instance publishes a new root. The old resident
    // state must not be relabeled as that root's state.
    const other=openSnapshotStore(db);
    try{
      writeFileSync(path.join(dir,"c.ts"),"export const stable=2;");
      const external=capture(other,m).captureAccess(m);
      assert.equal(session.captureAccess(m).access.snapshotHash,external.access.snapshotHash);
    }finally{other.close();}
    writeFileSync(path.join(dir,"c.ts"),"export const stable=3;");
    const after=session.captureAccess(m);
    assert.equal(after.analysis.providerDetails[0].semanticMode,"persisted-dependency-fragments");
    assert.equal(after.analysis.providerDetails[0].reusedProjectFiles,0);
    parity(m,after.access);
  }finally{store.close();}
});
test("a replaced capture receipt cannot silently relabel resident compiler observations",t=>{
  const {dir,m,db}=fixture(t),store=openSnapshotStore(db);
  try{
    const session=capture(store,m),first=session.captureAccess(m),key=captureKey(m,"fragment");
    const record=store.readCapture(key);
    // The semantic root is identical, but another producer has replaced
    // the observation receipt. Resident ASTs must not borrow that evidence.
    record.receipt.project.state.zeroSemanticDiagnostics.reverse();
    const saved=store.rememberCapture(key,first.access.snapshotHash,record.receipt);
    assert.notEqual(saved.hash,record.receiptHash);
    const target=path.join(dir,"view.ts");
    writeFileSync(target,readFileSync(target,"utf8")+"\nexport const changed=1;");
    const next=session.captureAccess(m);
    assert.equal(next.analysis.providerDetails[0].parsedProjectFiles,3);
    assert.equal(next.analysis.providerDetails[0].semanticMode,"persisted-dependency-fragments");
    parity(m,next.access);
  }finally{store.close();}
});
test("failed capture keeps pinned roots and does not reuse a mutated compiler state",t=>{
  const {dir,m,db}=fixture(t),store=openSnapshotStore(db);
  try{
    const session=capture(store,m),first=session.captureAccess(m);
    const config=path.join(dir,"tsconfig.json"),text=readFileSync(config,"utf8");
    writeFileSync(config,"{invalid json");
    assert.throws(()=>session.captureAccess(m));
    assert.equal(store.open(first.access.snapshotHash).snapshotHash,first.access.snapshotHash);
    writeFileSync(config,text);
    const target=path.join(dir,"view.ts");
    writeFileSync(target,readFileSync(target,"utf8")+"\nexport const changed=1;");
    const next=session.captureAccess(m);
    assert.equal(next.analysis.providerDetails[0].parsedProjectFiles,3);
    assert.equal(next.analysis.providerDetails[0].semanticMode,"persisted-dependency-fragments");
    parity(m,next.access);
  }finally{store.close();}
});
test("independent MCP stdio clients share a resident compiler with isolated pinned baselines", {skip:process.platform==="win32"},async t=>{
  const {dir,m,db,socket}=fixture(t);
  const owner=await openSharedCapture({manifest:m,snapshotStore:db,socket});
  let a,b,c;
  try{
    a=await connect(socket);b=await connect(socket);
    const first=await a.call("gs_status"),second=await b.call("gs_status");
    assert.equal(first.current.snapshot,second.current.snapshot);
    assert.equal(first.analysisRuns,1);assert.equal(second.analysisRuns,0);
    assert.equal(second.lastAnalysis.persistentCapture.hit,true);
    await assert.rejects(openSharedCapture({manifest:m,snapshotStore:db,socket}),/EADDRINUSE/);
    const target=path.join(dir,"view.ts"),oldText=readFileSync(target,"utf8");
    writeFileSync(target,oldText+"\nexport const changed=1;");
    const next=await b.call("gs_refresh",{expectedCurrent:second.current.snapshot,review:false});
    const stats=next.lastAnalysis.providerDetails[0];
    assert.equal(stats.parsedProjectFiles,1);assert.equal(stats.reusedProjectFiles,2);
    assert.equal(next.lastAnalysis.persistentSnapshot.reusedFragments,2);
    assert.equal(next.review.status,"deferred");
    assert.equal((await a.call("gs_status")).current.snapshot,first.current.snapshot);
    assert.equal((await a.call("gs_source",{snapshot:first.current.snapshot,file:"view.ts"})).text,oldText);
    const updated=await a.call("gs_refresh",{expectedCurrent:first.current.snapshot,review:false});
    assert.equal(updated.current.snapshot,next.current.snapshot);
    assert.equal(updated.lastAnalysis.persistentCapture.hit,true);
    const checkpoint=await b.call("gs_checkpoint",{expectedCurrent:next.current.snapshot,expectedBaseline:second.baseline.snapshot});
    assert.equal(checkpoint.baseline.snapshot,next.current.snapshot);
    assert.equal((await a.call("gs_status")).baseline.snapshot,first.current.snapshot);
    await a.client.close();a=undefined;await b.client.close();b=undefined;
    // The resident compiler survives every agent disconnecting.
    c=await connect(socket);
    assert.equal((await c.call("gs_status")).current.snapshot,next.current.snapshot);
    a=await connect(socket);
    const fresh=await a.call("gs_status");
    // Two clients request the same newly edited snapshot concurrently.
    writeFileSync(target,oldText+"\nexport const changed=3;");
    const concurrent=await Promise.all([
      c.call("gs_refresh",{expectedCurrent:next.current.snapshot,review:false}),
      a.call("gs_refresh",{expectedCurrent:fresh.current.snapshot,review:false})
    ]);
    const analyzed=concurrent.find(r=>!r.lastAnalysis.persistentCapture.hit);
    const reused=concurrent.find(r=>r.lastAnalysis.persistentCapture.hit);
    assert.ok(analyzed&&reused);
    assert.equal(analyzed.current.snapshot,reused.current.snapshot);
    assert.equal(analyzed.lastAnalysis.providerDetails[0].parsedProjectFiles,1);
    assert.equal(analyzed.lastAnalysis.providerDetails[0].reusedProjectFiles,2);
    assert.equal(analyzed.current.snapshot,engine.captureManifest(m,{identity:"fragment"}).graph.snapshotHash);
  }finally{
    for(const peer of [a,b,c])if(peer)await peer.client.close();
    await owner.close();
  }
  assert.equal(existsSync(socket),false);
  const restarted=await openSharedCapture({manifest:m,snapshotStore:db,socket});
  try{
    const peer=await connect(socket);
    try{assert.equal((await peer.call("gs_status")).lastAnalysis.persistentCapture.hit,true);}
    finally{await peer.client.close();}
  }finally{await restarted.close();}
});
test("shared capture endpoint is scoped to the configured private directory", {skip:process.platform==="win32"},async t=>{
  const {dir,m,db}=fixture(t),publicDir=path.join(dir,"public");
  mkdirSync(publicDir,{mode:0o755});
  await assert.rejects(openSharedCapture({manifest:m,snapshotStore:db,socket:path.join(publicDir,"capture.sock")}),/owner-private/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,cpSync,existsSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {engine} from "../src/graph.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {openSharedCapture,openSharedCapturePool} from "../src/shared-capture.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {createAgentSession} from "../src/agent-session.mjs";
import {DatabaseSync} from "node:sqlite";
import {inflateRawSync} from "node:zlib";
import {compareAccess} from "../src/change.mjs";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {captureKey} from "../src/capture-receipt.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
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

test("shared directory views reuse exact immutable routing while returning detached results",t=>{
  const {m,db}=fixture(t),store=openSnapshotStore(db,{cacheBytes:0,sharedViews:true});
  try{
    const captured=capture(store,m).captureAccess(m),first=captured.access;
    const before=store.stats(),second=store.open(first.snapshotHash);
    assert.equal(store.stats().viewBuilds,before.viewBuilds);
    assert.equal(store.stats().viewHits,before.viewHits+1);
    assert.equal(store.stats().objectsRead,before.objectsRead);
    assert.strictEqual(first.fragment("view.ts"),second.fragment("view.ts"));
    second.summary.nodes=0;second.relations.length=0;
    assert.ok(first.summary.nodes>0);
    assert.ok(first.relations.length>0);
    const nodes=second.select("nodes","file","view.ts");nodes[0].name="mutated";
    assert.notEqual(first.select("nodes","file","view.ts")[0].name,"mutated");
    const graph=first.materialize();
    assert.equal(graph.snapshotHash,first.snapshotHash);
    assert.strictEqual(second.materialize(),graph);
    assert.equal(store.stats().materializationBuilds,1);
    assert.equal(store.stats().materializationHits,1);
    assert.ok(Object.isFrozen(graph.nodes[0]));
    const checked=store.stats().objectsRead;
    assert.equal(store.verify(first.snapshotHash).status,"verified");
    assert.ok(store.stats().objectsRead>checked);
    assert.equal(store.stats().materializationHits,1);
  }finally{store.close();}
});

test("multi-project owner shares immutable storage, evicts compiler state and preserves pinned agent roots",{skip:process.platform==="win32"},async t=>{
  const a=fixture(t),b=fixture(t),resources=createNativeResourcePool({maxBytes:1024**3});
  const pool=await openSharedCapturePool({projects:[{id:"a",manifest:a.m},{id:"alias",manifest:a.m},{id:"b",manifest:b.m}],
    socketDirectory:a.dir,snapshotStore:a.db,resources,cacheBytes:0});
  const clients=[];
  const open=async id=>{const p=await connect(pool.projects.find(p=>p.id===id).address);clients.push(p);return p;};
  try{
    const ca=await open("a"),aa=await open("alias"),cb=await open("b");
    const first=await ca.call("gs_status"),alias=await aa.call("gs_status"),before=pool.stats();
    assert.equal(alias.current.snapshot,first.current.snapshot);
    assert.equal(alias.analysisRuns,0);
    assert.equal(before.owners,2);
    assert.equal(before.projects.find(p=>p.id==="alias").owner,"a");
    assert.equal(before.projects.find(p=>p.id==="a").creations,1);
    assert.ok(before.storage.viewHits>0);
    const other=await cb.call("gs_status"),both=pool.stats();
    // Copies of the same program use distinct compiler input domains but
    // one content-addressed semantic root and immutable object set.
    assert.equal(other.current.snapshot,first.current.snapshot);
    assert.equal(both.storage.objects,before.storage.objects);
    assert.equal(both.storage.snapshots,1);
    assert.equal(both.storage.captureReceipts,2);
    const ua=both.projects.find(p=>p.id==="a"),ub=both.projects.find(p=>p.id==="b");
    assert.ok(ua.resident&&ub.resident&&ua.syntaxNodes>0);
    assert.equal(both.resources.estimatedBytes,ua.estimatedBytes+ub.estimatedBytes+both.lexical.estimatedBytes);
    assert.equal(other.lastAnalysis.providerDetails[0].lexicalPlanHits,3);
    assert.equal(other.lastAnalysis.providerDetails[0].lexicalPlanBuilds,0);
    assert.ok(both.lexical.hits>=3);
    assert.equal(both.lexical.entries,3);
    const budget=Math.max(ua.estimatedBytes,ub.estimatedBytes)+1024*1024;
    const pressure=pool.setBudget(budget);
    assert.equal(pressure.projects.find(p=>p.id==="a").resident,false);
    assert.equal(pressure.projects.find(p=>p.id==="b").resident,true);
    const original=readFileSync(path.join(a.dir,"view.ts"),"utf8");
    assert.equal((await ca.call("gs_source",{snapshot:first.current.snapshot,file:"view.ts"})).text,original);
    writeFileSync(path.join(a.dir,"view.ts"),original+"\nexport const changed=1;");
    const edited=await ca.call("gs_refresh",{expectedCurrent:first.current.snapshot,review:false});
    assert.equal(edited.lastAnalysis.providerDetails[0].semanticMode,"persisted-dependency-fragments");
    assert.equal(edited.lastAnalysis.providerDetails[0].parsedProjectFiles,3);
    assert.equal(edited.lastAnalysis.persistentSnapshot.reusedFragments,2);
    assert.equal(edited.current.snapshot,engine.captureManifest(a.m,{identity:"fragment"}).graph.snapshotHash);
    assert.equal((await cb.call("gs_status")).current.snapshot,other.current.snapshot);
    assert.equal((await aa.call("gs_status")).current.snapshot,first.current.snapshot);
    assert.equal(pool.stats().projects.find(p=>p.id==="b").resident,false);
    const replay=await cb.call("gs_refresh",{expectedCurrent:other.current.snapshot,review:false});
    assert.equal(replay.lastAnalysis.persistentCapture.hit,true);
    assert.equal(pool.stats().projects.find(p=>p.id==="b").resident,false);
    // A native resource can compete for the same allowance. Neither
    // eviction nor zero residency destroys the graph or review baseline.
    let nativeBytes=budget;
    const native=resources.register("test-native-cache",target=>{nativeBytes=target;return target;},{priority:2});
    try{
      native.update(nativeBytes);
      assert.equal(pool.stats().projects.find(p=>p.id==="a").resident,false);
      assert.equal(pool.stats().resources.estimatedBytes,budget);
      pool.setBudget(0);
      const report=await ca.call("gs_capture_resources");
      assert.equal(report.resources.estimatedBytes,0);
      assert.equal(report.lexical.entries,0);
      assert.equal(report.storage.snapshots,2);
      const review=await ca.call("gs_review",{expectedCurrent:edited.current.snapshot,expectedBaseline:first.baseline.snapshot});
      assert.ok(review.counts.addedNodes>0);
      assert.equal((await cb.call("gs_source",{snapshot:other.current.snapshot,file:"view.ts"})).text,original);
    }finally{native.close();}
  }finally{
    await Promise.allSettled(clients.map(p=>p.client.close()));await pool.close();
  }
  for(const p of pool.projects)assert.equal(existsSync(p.address),false);
  assert.equal(resources.stats().estimatedBytes,0);
  assert.equal(resources.stats().clients,0);
});

test("partial multi-project listener startup rolls back only its own endpoints",{skip:process.platform==="win32"},async t=>{
  const {dir,m,db}=fixture(t),socket=path.join(dir,"occupied.sock");
  const other=await openSharedCapture({manifest:m,snapshotStore:db,socket});
  try{
    await assert.rejects(openSharedCapturePool({projects:[{id:"new",manifest:m},{id:"occupied",manifest:m}],
      socketDirectory:dir,snapshotStore:db}),/EADDRINUSE/);
    assert.equal(existsSync(path.join(dir,"new.sock")),false);
    assert.equal(existsSync(socket),true);
    const peer=await connect(socket);
    try{assert.ok((await peer.call("gs_status")).current.snapshot);}finally{await peer.client.close();}
  }finally{await other.close();}
});

test("configured pool CLI serves standard MCP clients and closes all endpoints on SIGTERM",{skip:process.platform==="win32"},async t=>{
  const {dir,m,db}=fixture(t),config=path.join(dir,"pool.json");
  writeFileSync(config,JSON.stringify({schema:"gs-code/capture-pool-v1",snapshotStore:path.basename(db),
    socketDirectory:".",maxBytes:0,projects:[{id:"wallet",manifest:path.basename(m)}]}));
  const child=spawn(process.execPath,[entry,"--capture-pool",config,"--evolution-store",path.join(dir,"research")],{stdio:["ignore","ignore","pipe"]});
  const exited=once(child,"exit");
  let peer;
  try{
    await new Promise((resolve,reject)=>{
      let output="";
      const timer=setTimeout(()=>reject(Error("Capture pool CLI startup timeout: "+output)),20000);
      child.stderr.on("data",chunk=>{
        output+=chunk;
        if(output.includes("GS Code capture pool ready: ")){clearTimeout(timer);resolve();}
      });
      child.once("error",error=>{clearTimeout(timer);reject(error);});
      child.once("exit",code=>{clearTimeout(timer);reject(Error("Capture pool CLI exited "+code+": "+output));});
    });
    peer=await connect(path.join(dir,"wallet.sock"));
    const status=await peer.call("gs_status"),resources=await peer.call("gs_capture_resources");
    assert.ok(status.current.snapshot);
    assert.equal(resources.resources.maxBytes,0);
    assert.equal(resources.projects[0].resident,false);
  }finally{
    if(peer)await peer.client.close();
    if(child.exitCode===null&&child.signalCode===null)child.kill("SIGTERM");
    const [code,signal]=await exited;
    assert.equal(signal,null);assert.equal(code,0);
  }
  assert.equal(existsSync(path.join(dir,"wallet.sock")),false);
});

test("one resource domain supports fragment projects and mixed-provider Merkle workspaces",{skip:process.platform==="win32"},async t=>{
  const a=fixture(t),b=fixture(t);
  cpSync(fileURLToPath(new URL("../examples/http-wallet/",import.meta.url)),b.dir,{recursive:true});
  const pool=await openSharedCapturePool({projects:[{id:"wallet",manifest:a.m},
    {id:"workspace",manifest:b.m,identity:"merkle"}],socketDirectory:a.dir,snapshotStore:a.db,maxBytes:0});
  const clients=[];
  try{
    for(const p of pool.projects)clients.push(await connect(p.address));
    const [ca,cb]=clients,one=await ca.call("gs_status"),two=await cb.call("gs_status");
    assert.equal(one.current.snapshotIdentity,"gs-code/snapshot-fragments-v1");
    assert.equal(two.current.snapshotIdentity,"gs-code/snapshot-merkle-v1");
    assert.equal(two.current.producer.id,"workspace");
    assert.equal(two.current.components.length,2);
    assert.equal(pool.stats().residentOwners,0);
    assert.equal(pool.stats().storage.cachedBytes,0);
    assert.equal(pool.stats().resources.estimatedBytes,0);
    const ledger=path.join(b.dir,"backend/ledger.py"),old=readFileSync(ledger,"utf8");
    writeFileSync(ledger,old.replace("100 - 30","100 + 30"));
    const edited=await cb.call("gs_refresh",{expectedCurrent:two.current.snapshot,review:false});
    assert.notEqual(edited.current.snapshot,two.current.snapshot);
    assert.equal(edited.current.snapshot,engine.captureManifest(b.m,{identity:"merkle"}).graph.snapshotHash);
    assert.equal((await ca.call("gs_status")).current.snapshot,one.current.snapshot);
    assert.equal(pool.stats().storage.snapshots,3);
    assert.equal(pool.stats().resources.estimatedBytes,0);
  }finally{await Promise.allSettled(clients.map(p=>p.client.close()));await pool.close();}
});

test("shared lexical plans rebind identical syntax to distinct file identities and checker environments",{skip:process.platform==="win32"},async t=>{
  const code=String.raw`import {value} from "./value";
    export const answer=value;
    export async function load(){
      const response=await f\u0065tch("/api");
      return (await response.json()) as {count:number};
    }`;
  const a=fixture(t,{"value.ts":"export const value=1n;","consumer.ts":code});
  const b=fixture(t,{"value.ts":'export const value="ready" as const;',"renamed.ts":code,
    "global.d.ts":"declare function fetch(input:string):Promise<{json():Promise<any>}>;"});
  const pool=await openSharedCapturePool({projects:[{id:"a",manifest:a.m},{id:"b",manifest:b.m}],
    socketDirectory:a.dir,snapshotStore:a.db,maxBytes:1024**3});
  const clients=[];
  try{
    for(const p of pool.projects)clients.push(await connect(p.address));
    const [ca,cb]=clients,one=await ca.call("gs_status"),two=await cb.call("gs_status");
    const stats=two.lastAnalysis.providerDetails[0];
    assert.ok(stats.lexicalPlanHits>=1);
    assert.ok(stats.lexicalNodesAvoided>0);
    assert.equal(stats.lexicalPlanFallbacks,0);
    assert.notEqual(one.current.snapshot,two.current.snapshot);
    const ga=engine.captureManifest(a.m,{identity:"fragment"}).graph,gb=engine.captureManifest(b.m,{identity:"fragment"}).graph;
    assert.equal(one.current.snapshot,ga.snapshotHash);
    assert.equal(two.current.snapshot,gb.snapshotHash);
    const fa=await ca.call("gs_find",{query:"answer"}),fb=await cb.call("gs_find",{query:"answer"});
    assert.equal(fa.items[0].file,"consumer.ts");
    assert.equal(fb.items[0].file,"renamed.ts");
    assert.notEqual(fa.items[0].id,fb.items[0].id);
    assert.match(fa.items[0].type,/1n/);assert.match(fb.items[0].type,/ready/);
    assert.equal(one.current.interfaces,1);
    assert.equal(two.current.interfaces,0);
    assert.ok(pool.stats().lexical.hits>=1);
  }finally{await Promise.allSettled(clients.map(p=>p.client.close()));await pool.close();}
});

test("incremental reverse dependency rows replace removed imports and preserve new affected closures",t=>{
  const {dir,m,db}=fixture(t,{"a.ts":"export const a=1;","b.ts":"export const b=2;",
    "consumer.ts":'import {a} from "./a";export const result=a;',
    "dependent.ts":'import {result} from "./consumer";export const output=result;',
    "stable.ts":"export const stable=3;"});
  const store=openSnapshotStore(db);
  try{
    const session=capture(store,m);
    const first=session.captureAccess(m);
    parity(m,first.access);
    writeFileSync(path.join(dir,"consumer.ts"),'import {b} from "./b";export const result=b;');
    const redirected=session.captureAccess(m),d=redirected.analysis.providerDetails[0];
    parity(m,redirected.access);
    assert.equal(d.reverseIndexMode,"incremental");
    assert.equal(d.changedDependencyRows,1);
    assert.ok(d.reusedDependencyRows>0&&d.reusedResolutionRows>0);
    assert.equal(d.analyzedSemanticFiles,2);
    writeFileSync(path.join(dir,"a.ts"),"export const a=10;");
    const detached=session.captureAccess(m),e=detached.analysis.providerDetails[0];
    parity(m,detached.access);
    assert.equal(e.reverseIndexMode,"reused");assert.equal(e.changedDependencyRows,0);
    assert.equal(e.hashedResolutionRows,0);assert.equal(e.analyzedSemanticFiles,1);
    writeFileSync(path.join(dir,"b.ts"),"export const b=20;");
    const attached=session.captureAccess(m),f=attached.analysis.providerDetails[0];
    parity(m,attached.access);
    assert.equal(f.reverseIndexMode,"reused");assert.equal(f.analyzedSemanticFiles,3);
    assert.equal(attached.analysis.persistentSnapshot.reusedFragments,2);
  }finally{store.close();}
});

test("shared store owns immutable ordered-pair reviews and evicts reports without losing pinned roots",t=>{
  const {dir,m,db}=fixture(t,{"a.ts":"export const a=1;","b.ts":'import {a} from "./a";export const b=a+1;'});
  const resources=createNativeResourcePool({maxBytes:128*1024**2});
  const store=openSnapshotStore(db,{sharedViews:true,resources,cacheBytes:0});
  try{
    const session=capture(store,m),a=session.captureAccess(m).access;
    writeFileSync(path.join(dir,"a.ts"),"export const a=2;");
    const b=session.captureAccess(m).access;
    const state=store.stats(),report=store.review(a,b),built=store.stats();
    assert.deepEqual(report,compareAccess(a,b));
    // The independent comparison above reads records; establish the
    // read baseline only after it finishes.
    const compared=store.stats();
    assert.equal(built.reviews.builds,1);
    assert.equal(built.reviews.entries,1);
    assert.ok(built.reviews.estimatedBytes>0);
    assert.equal(resources.stats().kinds["snapshot-review"].estimatedBytes,built.reviews.estimatedBytes);
    assert.equal(built.snapshots,state.snapshots);
    assert.equal(built.objects,state.objects);
    assert.ok(built.objectsRead>state.objectsRead);
    const a2=store.open(a.snapshotHash),b2=store.open(b.snapshotHash);
    assert.strictEqual(store.review(a2,b2),report);
    assert.equal(store.stats().objectsRead,compared.objectsRead);
    assert.equal(store.stats().reviews.hits,1);
    assert.ok(Object.isFrozen(report)&&Object.isFrozen(report.modifiedNodes[0].after));
    assert.throws(()=>{report.modifiedNodes[0].after.name="poison";},TypeError);
    assert.throws(()=>{report.verificationFiles.push("invented.ts");},TypeError);
    const independent=openSnapshotStore(db,{cacheBytes:0});
    try{assert.throws(()=>store.review(independent.open(a.snapshotHash),b),/views from this store/);}
    finally{independent.close();}
    const reverse=store.review(b,a);
    assert.equal(reverse.before,b.snapshotHash);
    assert.equal(reverse.after,a.snapshotHash);
    assert.notStrictEqual(reverse,report);
    assert.equal(store.stats().reviews.builds,2);
    assert.equal(store.stats().reviews.entries,2);
    const noChange=store.review(a,a);
    assert.equal(noChange.before,noChange.after);
    assert.deepEqual(noChange.changedFiles,[]);
    resources.setBudget(0);
    assert.equal(store.stats().reviews.entries,0);
    assert.equal(store.stats().reviews.evictions,3);
    assert.equal(resources.stats().estimatedBytes,0);
    const cold=store.review(a,b),again=store.review(a2,b2);
    assert.deepEqual(cold,report);
    assert.deepEqual(again,report);
    assert.notStrictEqual(cold,again);
    assert.equal(store.stats().reviews.bypasses,2);
    assert.equal(store.stats().reviews.entries,0);
    assert.equal(a.source("a.ts"),"export const a=1;");
    assert.equal(b.source("a.ts"),"export const a=2;");
    resources.setBudget(128*1024**2);
    assert.deepEqual(store.review(a,b),report);
    assert.equal(store.stats().reviews.entries,1);
    assert.equal(store.verify(a.snapshotHash).status,"verified");
  }finally{store.close();}
  assert.equal(resources.stats().clients,0);
  assert.equal(resources.stats().estimatedBytes,0);
});

test("MCP agents share one review across project aliases and equal semantic roots, retaining independent baselines",
  {skip:process.platform==="win32"},async t=>{
  const a=fixture(t),b=fixture(t),resources=createNativeResourcePool({maxBytes:1024**3});
  const pool=await openSharedCapturePool({projects:[{id:"a",manifest:a.m},{id:"alias",manifest:a.m},{id:"b",manifest:b.m}],
    socketDirectory:a.dir,snapshotStore:a.db,resources,cacheBytes:0});
  const peers=[];
  try{
    for(const id of ["a","alias","b","alias"])peers.push(await connect(pool.projects.find(p=>p.id===id).address));
    const initial=await Promise.all(peers.map(p=>p.call("gs_status")));
    assert.ok(initial.every(s=>s.current.snapshot===initial[0].current.snapshot));
    for(const f of [a,b]){
      const file=path.join(f.dir,"view.ts");
      writeFileSync(file,readFileSync(file,"utf8")+"\nexport const reviewShared=42;");
    }
    const edited=await Promise.all(peers.map((p,i)=>p.call("gs_refresh",{expectedCurrent:initial[i].current.snapshot,review:false})));
    assert.ok(edited.every(s=>s.current.snapshot===edited[0].current.snapshot));
    const pair={expectedBaseline:initial[0].current.snapshot,expectedCurrent:edited[0].current.snapshot};
    const before=pool.stats(),reports=await Promise.all(peers.map(p=>p.call("gs_review",pair))),after=pool.stats();
    assert.ok(reports[0].counts.addedNodes>0);
    for(const report of reports)assert.deepEqual(report,reports[0]);
    assert.equal(after.storage.reviews.builds-before.storage.reviews.builds,1);
    assert.equal(after.storage.reviews.hits-before.storage.reviews.hits,3);
    assert.equal(after.storage.reviews.entries,1);
    assert.ok(after.resources.kinds["snapshot-review"].estimatedBytes>0);
    const pages=await Promise.all(peers.map(p=>p.call("gs_changes",{...pair,section:"added-nodes",limit:20})));
    for(const page of pages)assert.deepEqual(page,pages[0]);
    const paged=pool.stats();
    assert.equal(paged.storage.reviews.builds,after.storage.reviews.builds);
    assert.equal(paged.storage.objectsRead,after.storage.objectsRead);
    assert.equal(paged.storage.objects,before.storage.objects);
    const checkpoint=await peers[0].call("gs_checkpoint",pair);
    assert.equal(checkpoint.baseline.snapshot,pair.expectedCurrent);
    assert.equal((await peers[1].call("gs_status")).baseline.snapshot,pair.expectedBaseline);
    pool.setBudget(0);
    assert.equal(pool.stats().storage.reviews.entries,0);
    const misses=pool.stats().storage.reviews.builds;
    assert.deepEqual(await peers[1].call("gs_review",pair),reports[0]);
    assert.deepEqual(await peers[2].call("gs_review",pair),reports[0]);
    assert.equal(pool.stats().storage.reviews.builds-misses,2);
    assert.equal(pool.stats().storage.reviews.entries,0);
    assert.equal(pool.stats().resources.estimatedBytes,0);
    assert.equal((await peers[3].call("gs_status")).baseline.snapshot,pair.expectedBaseline);
  }finally{
    await Promise.allSettled(peers.map(p=>p.client.close()));await pool.close();
  }
  assert.equal(resources.stats().clients,0);
});

test("shared reviews also preserve Merkle session semantics and detached in-process pages",t=>{
  const {dir,m,db}=fixture(t,{"a.ts":"export function f(n:number){return n+1;}"});
  const resources=createNativeResourcePool({maxBytes:128*1024**2});
  const store=openSnapshotStore(db,{sharedViews:true,resources,cacheBytes:0});
  try{
    const analyzer=engine.createCaptureSession({identity:"merkle",immutableSnapshots:true,snapshotStore:store});
    const a=createAgentSession({engine,manifest:m,snapshotStore:store,captureSession:analyzer,identity:"merkle"});
    const b=createAgentSession({engine,manifest:m,snapshotStore:store,captureSession:analyzer,identity:"merkle"});
    const old=a.status(),alsoOld=b.status();
    assert.equal(old.current.snapshot,alsoOld.current.snapshot);
    writeFileSync(path.join(dir,"a.ts"),"export function f(n:number){return n+2;}");
    const next=a.refresh({expectedCurrent:old.current.snapshot,review:false});
    b.refresh({expectedCurrent:old.current.snapshot,review:false});
    const pair={expectedBaseline:old.current.snapshot,expectedCurrent:next.current.snapshot};
    const first=a.changes({...pair,section:"modified-nodes"}),second=b.changes({...pair,section:"modified-nodes"});
    assert.ok(first.items.length>0);
    assert.deepEqual(first,second);
    first.items[0].after.name="mutated";
    assert.deepEqual(b.changes({...pair,section:"modified-nodes"}),second);
    assert.equal(store.stats().reviews.builds,1);
    assert.equal(store.stats().reviews.hits,2);
    resources.setBudget(0);
    assert.equal(store.stats().reviews.entries,0);
    assert.deepEqual(a.changes({...pair,section:"modified-nodes"}),second);
    assert.equal(store.stats().reviews.builds,2);
  }finally{store.close();}
  assert.equal(resources.stats().clients,0);
});

test("failed shared review is not admitted and can be recomputed from repaired immutable storage",t=>{
  const {dir,m,db}=fixture(t,{"a.ts":"export const a=1;"});
  const resources=createNativeResourcePool({maxBytes:128*1024**2});
  let store=openSnapshotStore(db,{sharedViews:true,resources,cacheBytes:0}),old,next;
  try{
    const session=capture(store,m);
    old=session.captureAccess(m).access.snapshotHash;
    writeFileSync(path.join(dir,"a.ts"),"export const a=2;");
    next=session.captureAccess(m).access.snapshotHash;
  }finally{store.close();}
  const sql=new DatabaseSync(db);
  let hash,data;
  try{
    const root=sql.prepare("SELECT directory FROM gs_snapshot_roots WHERE snapshot=?").get(old).directory;
    const directory=JSON.parse(inflateRawSync(sql.prepare("SELECT data FROM gs_snapshot_objects WHERE hash=?").get(root).data).toString("utf8"));
    hash=directory.fragments[0].impactTopology;
    data=sql.prepare("SELECT data FROM gs_snapshot_objects WHERE hash=?").get(hash).data;
    sql.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(Buffer.from("damaged review topology"),hash);
    store=openSnapshotStore(db,{sharedViews:true,resources,cacheBytes:0});
    const a=store.open(old),b=store.open(next);
    assert.throws(()=>store.review(a,b),/decompression failed|fingerprint mismatch/);
    assert.equal(store.stats().reviews.failures,1);
    assert.equal(store.stats().reviews.entries,0);
    assert.equal(store.stats().reviews.builds,0);
    sql.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(data,hash);
    const report=store.review(a,b);
    assert.deepEqual(report,compareAccess(a,b));
    assert.equal(store.stats().reviews.builds,1);
    assert.equal(store.stats().reviews.misses,2);
    assert.equal(store.stats().reviews.entries,1);
  }finally{
    store.close();
    if(hash&&data)sql.prepare("UPDATE gs_snapshot_objects SET data=? WHERE hash=?").run(data,hash);
    sql.close();
  }
  assert.equal(resources.stats().clients,0);
});

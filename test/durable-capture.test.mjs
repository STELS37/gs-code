import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,cpSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath,pathToFileURL} from "node:url";
import {DatabaseSync} from "node:sqlite";
import {engine} from "../src/graph.mjs";
import {createEngine} from "../src/engine.mjs";
import {digest} from "../src/snapshot.mjs";
import {recordObservations,observationsMatch,portableObservations,restoreObservations} from "../src/observations.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";

const wallet=fileURLToPath(new URL("../examples/wallet/",import.meta.url));
const workspace=fileURLToPath(new URL("../examples/http-wallet/",import.meta.url));
const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
function temp(t){
  const root=mkdtempSync(path.join(tmpdir(),"gs-durable-capture-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
}
const put=(root,name,text)=>writeFileSync(path.join(root,name),text);
const json=(root,name,value)=>put(root,name,JSON.stringify(value));
function setup(root,files,options={}){
  json(root,"gs-code.json",{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(root,"tsconfig.json",{compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},...options,files});
  return path.join(root,"gs-code.json");
}
function capture(manifest,db,analysisEngine=engine,{verify=false}={}){
  const store=openSnapshotStore(db);
  try{
    const session=analysisEngine.createCaptureSession({identity:"merkle",immutableSnapshots:true,snapshotStore:store});
    const result=session.captureAccess(manifest),stats=store.stats();
    if(verify)assert.equal(store.verify(result.access.snapshotHash).status,"verified");
    return {snapshot:result.access.snapshotHash,summary:result.access.summary,analysis:result.analysis,stats};
  }finally{store.close();}
}
function parity(manifest,result){
  const cold=engine.captureManifest(manifest,{identity:"merkle"});
  assert.equal(result.snapshot,cold.graph.snapshotHash);
  return cold.graph;
}

test("portable observation replay distinguishes undefined, null, negative zero and argument order",()=>{
  const read=(a,b)=>JSON.stringify([a===undefined?"undefined":a===null?"null":Object.is(a,-0)?"-0":a,Object.keys(b)]);
  const readers={read},rec=recordObservations();
  rec.observe("read",[undefined,{b:1,a:2}],read);
  rec.observe("read",[null,{b:1,a:2}],read);
  rec.observe("read",[-0,{a:2,b:1}],read);
  rec.observe("read",[0,{a:2,b:1}],read);
  const observations=rec.finish();
  assert.equal(observations.length,4);
  const encoded=JSON.parse(JSON.stringify(portableObservations(observations,readers)));
  const restored=restoreObservations(encoded,readers);
  assert.ok(observationsMatch(restored));
  assert.equal(restored[0].args[0],undefined);assert.equal(restored[1].args[0],null);
  assert.ok(Object.is(restored[2].args[0],-0));assert.ok(Object.is(restored[3].args[0],0));
  assert.deepEqual(Object.keys(restored[0].args[1]),["b","a"]);
  assert.equal(restoreObservations(encoded,{}),null);
  assert.equal(portableObservations(observations,{read:()=>0}),null);
});

test("independent workspace sessions reuse an observed root without reading record blocks",t=>{
  const root=temp(t);cpSync(workspace,root,{recursive:true});
  const manifest=path.join(root,"gs-code.json"),db=path.join(root,"capture.db");
  const first=capture(manifest,db),hit=capture(manifest,db);
  assert.equal(first.analysis.persistentCapture.replayable,true);
  assert.equal(hit.snapshot,first.snapshot);assert.equal(hit.analysis.analyzed,0);
  assert.equal(hit.analysis.reused,2);assert.equal(hit.analysis.persistentCapture.hit,true);
  assert.equal(hit.stats.objectsRead,1);assert.equal(hit.stats.captureReceipts,1);
  assert.equal(hit.stats.snapshots,1);assert.equal(hit.stats.objects,first.stats.objects);
  const config=JSON.parse(readFileSync(manifest,"utf8"));
  delete config.components.find(c=>c.id==="frontend").http;
  writeFileSync(manifest,JSON.stringify(config));
  const changed=capture(manifest,db);
  assert.equal(changed.analysis.persistentCapture.hit,false);
  assert.notEqual(changed.snapshot,first.snapshot);parity(manifest,changed);
  assert.equal(capture(manifest,db).analysis.persistentCapture.hit,true);
});

test("edited standalone TypeScript capture rebinds persisted declarations and flow layouts across processes",t=>{
  const root=temp(t),db=path.join(root,"capture.db"),files=["value.ts","barrel.ts","consumer.ts","independent.ts","independent-user.ts","http.ts"];
  const manifest=setup(root,files);
  put(root,"value.ts",'export const seed=1n; export function f(){return seed;}');
  put(root,"barrel.ts",'export {f} from "./value.js";');
  put(root,"consumer.ts",'import {f} from "./barrel.js"; export const result=f();');
  put(root,"independent.ts",'export function stable(x:bigint){const a={x}; const g=(n:bigint)=>n+1n; return g(a.x);} export class Counter { value=1n; get v(){return this.value;} set v(n:bigint){this.value=n;} }');
  put(root,"independent-user.ts",'import {stable,Counter} from "./independent.js"; export function use(x:bigint){const c=new Counter(); return stable(x)+c.v;}');
  put(root,"http.ts",'export async function load(){const response=await fetch("/api");return await response.json() as {amount:number};}');
  const first=capture(manifest,db);assert.equal(first.analysis.persistentCapture.replayable,true);
  put(root,"value.ts",'export const seed="ready" as const; export function f(){return seed;}');
  const changed=capture(manifest,db,engine,{verify:true}),details=changed.analysis.providerDetails[0];
  assert.equal(details.semanticMode,"persisted-dependency-fragments");
  assert.equal(details.parsedProjectFiles,6);assert.equal(details.reusedProjectFiles,0);
  assert.equal(details.analyzedSemanticFiles,3);assert.equal(details.reusedSemanticFiles,3);
  assert.ok(details.reusedSemanticFlowPorts>0);
  const graph=parity(manifest,changed);
  assert.match(graph.nodes.find(n=>n.name==="result").type,/ready/);
  assert.notEqual(changed.snapshot,first.snapshot);
  put(root,"independent-user.ts",'import {stable,Counter} from "./independent.js"; export function use(x:bigint){const c=new Counter();return stable(x)+c.v+9n;}');
  const next=capture(manifest,db);
  assert.equal(next.analysis.providerDetails[0].reusedSemanticFiles,5);
  assert.equal(next.analysis.providerDetails[0].analyzedSemanticFiles,1);
  parity(manifest,next);
  assert.equal(capture(manifest,db).analysis.persistentCapture.hit,true);
});

test("persisted dependency domains invalidate shared global and external declarations",t=>{
  const root=temp(t),db=path.join(root,"capture.db");
  const manifest=setup(root,["seed.ts","augment.ts","consumer.ts","independent.ts","external.d.ts"]);
  put(root,"seed.ts",'export type Mode="on";');
  put(root,"augment.ts",'import type {Mode} from "./seed"; declare global {interface SharedConfig {mode:Mode;}} export {};');
  put(root,"consumer.ts",'export function getMode(x:SharedConfig){return x.mode;} export const ext=gsFixtureExternal;');
  put(root,"independent.ts",'export const stable=1n;');
  put(root,"external.d.ts",'declare const gsFixtureExternal: number;');
  capture(manifest,db);
  put(root,"seed.ts",'export type Mode="off";');
  const changed=capture(manifest,db),details=changed.analysis.providerDetails[0];
  assert.equal(details.reusedSemanticFiles,0);assert.ok(details.semanticReasons.includes("shared-compiler-domain-changed"));
  assert.match(parity(manifest,changed).nodes.find(n=>n.name==="getMode").type,/off/);
  put(root,"external.d.ts",'declare const gsFixtureExternal: string;');
  const next=capture(manifest,db);
  assert.equal(next.analysis.providerDetails[0].reusedSemanticFiles,0);
  assert.equal(parity(manifest,next).nodes.find(n=>n.name==="ext").type,"string");
});

test("negative import lookup and source membership invalidate durable receipts",t=>{
  const root=temp(t),db=path.join(root,"capture.db");
  const manifest=path.join(root,"gs-code.json");
  json(root,"gs-code.json",{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(root,"tsconfig.json",{compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},include:["*.ts"]});
  put(root,"consumer.ts",'import {value} from "./new-dependency"; export const result=value;');
  put(root,"independent.ts",'export const stable=1n;');
  const missing=capture(manifest,db);assert.ok(missing.summary.compilerErrors>0);
  put(root,"new-dependency.ts",'export const value: string="ready";');
  const next=capture(manifest,db);
  assert.equal(next.analysis.persistentCapture.hit,false);
  assert.equal(next.analysis.providerDetails[0].reusedSemanticFiles,0);
  assert.equal(parity(manifest,next).nodes.find(n=>n.name==="result").type,"string");
  assert.equal(next.summary.compilerErrors,0);
});

test("durable receipt identity covers actual adapter implementation and corrupt receipts rebuild",t=>{
  const root=temp(t),db=path.join(root,"capture.db"),manifest=path.join(root,"gs-code.json");
  json(root,"gs-code.json",{schema:"gs-code/project-v1",provider:"fixture",target:"data.txt"});
  put(root,"data.txt","value");put(root,"implementation.txt","version one");
  const impl=pathToFileURL(path.join(root,"implementation.txt")).href;
  let calls=0;
  const provider={observedInputs:true,persistentReaders:{"fixture.read":readFileSync},persistentFiles:[impl],
    descriptor:{id:"fixture",version:"1",title:"Fixture",capabilities:[]},
    analyze(target,options,context){calls++;const input=context.observe("fixture.read",[target,"utf8"],readFileSync);
      return {compiler:"1",configHash:digest(input),inputs:[],nodes:[],edges:[],effects:[],boundaries:[],diagnostics:[]};}};
  const make=()=>createEngine([provider]);
  const first=capture(manifest,db,make());assert.equal(calls,1);
  assert.equal(capture(manifest,db,make()).analysis.persistentCapture.hit,true);assert.equal(calls,1);
  put(root,"implementation.txt","version two");
  const changed=capture(manifest,db,make());
  assert.equal(changed.analysis.persistentCapture.reason,"implementation-or-receipt-changed");assert.equal(calls,2);
  assert.equal(changed.snapshot,first.snapshot);
  const raw=new DatabaseSync(db);
  try{raw.exec("UPDATE gs_snapshot_capture_cache SET data=x'00'");}finally{raw.close();}
  const recovered=capture(manifest,db,make());
  assert.equal(recovered.analysis.persistentCapture.reason,"receipt-unreadable");assert.equal(calls,3);
  assert.equal(recovered.snapshot,first.snapshot);assert.equal(recovered.stats.captureReceipts,1);
  assert.equal(capture(manifest,db,make()).analysis.persistentCapture.hit,true);
});

test("MCP independent live sessions reuse the current root and rebind after an edit without explicit resume",async t=>{
  const root=temp(t);cpSync(wallet,root,{recursive:true});
  const manifest=path.join(root,"gs-code.json"),db=path.join(root,"capture.db");
  async function run(){
    const client=new Client({name:"gs-durable-capture-test",version:"1"});
    try{
      await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--manifest",manifest,
        "--snapshot-identity","merkle","--snapshot-store",db]}));
      const call=async(name,args={})=>{
        const r=await client.callTool({name,arguments:args});
        assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
      };
      return {status:await call("gs_status"),found:await call("gs_find",{query:"transfer",context:{count:1}})};
    }finally{await client.close();}
  }
  const first=await run(),hit=await run();
  assert.equal(first.status.analysisRuns,1);assert.equal(hit.status.analysisRuns,0);
  assert.equal(hit.status.lastAnalysis.persistentCapture.hit,true);
  assert.deepEqual(hit.found,first.found);
  const target=path.join(root,"view.ts");
  writeFileSync(target,readFileSync(target,"utf8")+"\nexport const edited=1;\n");
  const next=await run();
  assert.equal(next.status.analysisRuns,1);
  assert.equal(next.status.lastAnalysis.providerDetails[0].semanticMode,"persisted-dependency-fragments");
  assert.equal(next.status.lastAnalysis.providerDetails[0].reusedSemanticFiles,2);
  assert.notEqual(next.status.current.snapshot,first.status.current.snapshot);
  assert.equal(next.status.current.snapshot,engine.captureManifest(manifest,{identity:"merkle"}).graph.snapshotHash);
});

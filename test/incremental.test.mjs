import test from "node:test";
import assert from "node:assert/strict";
import {cpSync,mkdtempSync,readFileSync,writeFileSync,rmSync,mkdirSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {engine} from "../src/graph.mjs";
import {createEngine} from "../src/engine.mjs";
import {recordObservations,observationsMatch} from "../src/observations.mjs";
import {digest} from "../src/snapshot.mjs";
import {mergeOrderedRecordRuns} from "../src/ordered-records.mjs";
import {canonicalTypeDisplay} from "../src/adapters/typescript-types.mjs";

function temp(t) {
  const root=mkdtempSync(path.join(tmpdir(),"gs-code-incremental-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}
const json=(file,value)=>writeFileSync(file,JSON.stringify(value));
function parity(manifest,session,analyzed,reused) {
  const next=session.captureManifest(manifest);
  assert.deepEqual({graph:next.graph,sources:next.sources},engine.captureManifest(manifest));
  assert.equal(next.analysis.analyzed,analyzed);
  assert.equal(next.analysis.reused,reused);
  return next;
}
test("cross-language capture reuses unchanged components and rebinds workspace links",t=>{
  const root=temp(t);
  cpSync(fileURLToPath(new URL("../examples/http-wallet/",import.meta.url)),root,{recursive:true});
  const manifest=path.join(root,"gs-code.json"),session=engine.createCaptureSession();
  const initial=parity(manifest,session,2,0);
  const unchanged=parity(manifest,session,0,2);
  assert.equal(unchanged.graph.snapshotHash,initial.graph.snapshotHash);
  const ledger=path.join(root,"backend/ledger.py");
  const old=readFileSync(ledger,"utf8");
  writeFileSync(ledger,old.replace("100 - 30","100 + 30"));
  const edited=parity(manifest,session,1,1);
  assert.notEqual(edited.graph.snapshotHash,initial.graph.snapshotHash);
  assert.deepEqual(edited.analysis.providers,[{provider:"python",mode:"analyzed"},{provider:"typescript",mode:"reused"}]);
  assert.equal(edited.graph.components.find(c=>c.id==="frontend").snapshotHash,
    initial.graph.components.find(c=>c.id==="frontend").snapshotHash);
  edited.graph.nodes.length=0;edited.sources.clear();
  parity(manifest,session,0,2);
  const config=JSON.parse(readFileSync(manifest,"utf8"));
  delete config.components.find(c=>c.id==="frontend").http;
  json(manifest,config);
  parity(manifest,session,0,2);
  writeFileSync(ledger,old);
  parity(manifest,session,1,1);
  // A failed capture must not replace the last successful component cache.
  const saved=readFileSync(manifest);
  writeFileSync(manifest,"invalid json");
  assert.throws(()=>session.captureManifest(manifest));
  writeFileSync(manifest,saved);
  parity(manifest,session,0,2);
});
test("TypeScript invalidates negative import lookups, external declarations, and inherited config",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"base.json"),{compilerOptions:{strict:true,noEmit:true,module:"commonjs",types:[]}});
  json(path.join(root,"tsconfig.json"),{extends:"./base.json",files:["main.ts"]});
  writeFileSync(path.join(root,"main.ts"),'import {value} from "./dependency"; export const result=value;\n');
  const session=engine.createCaptureSession();
  const missing=parity(manifest,session,1,0);
  assert.ok(missing.graph.diagnostics.some(d=>d.code===2307));
  parity(manifest,session,0,1);
  const dependency=path.join(root,"dependency.ts");
  writeFileSync(dependency,"export const value=1;\n");
  const resolved=parity(manifest,session,1,0);
  assert.ok(!resolved.graph.diagnostics.some(d=>d.code===2307));
  rmSync(dependency);
  const declarations=path.join(root,"dependency.d.ts");
  writeFileSync(declarations,"export declare const value: number;\n");
  parity(manifest,session,1,0);
  writeFileSync(declarations,"export declare const value: string;\n");
  const changed=parity(manifest,session,1,0);
  assert.equal(changed.graph.nodes.find(n=>n.name==="result").type,"string");
  assert.equal(changed.analysis.providerDetails[0].reusedSemanticFiles,0);
  json(path.join(root,"base.json"),{compilerOptions:{strict:false,noEmit:true,module:"commonjs",types:[]}});
  parity(manifest,session,1,0);
  parity(manifest,session,0,1);
});
test("TypeScript invalidates wildcard source membership and package metadata",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{module:"nodenext",moduleResolution:"nodenext",noEmit:true,types:[]},include:["*.ts"]});
  const pkg=path.join(root,"node_modules","fixture");
  mkdirSync(pkg,{recursive:true});
  json(path.join(pkg,"package.json"),{name:"fixture",types:"a.d.ts"});
  writeFileSync(path.join(pkg,"a.d.ts"),"export declare const value: number;\n");
  writeFileSync(path.join(pkg,"b.d.ts"),"export declare const value: string;\n");
  writeFileSync(path.join(root,"main.ts"),'import {value} from "fixture"; export const result=value;\n');
  const session=engine.createCaptureSession();
  parity(manifest,session,1,0);parity(manifest,session,0,1);
  json(path.join(pkg,"package.json"),{name:"fixture",types:"b.d.ts"});
  const changed=parity(manifest,session,1,0);
  assert.equal(changed.graph.nodes.find(n=>n.name==="result").type,"string");
  const added=path.join(root,"added.ts");
  writeFileSync(added,"export const added=123;\n");
  assert.ok(parity(manifest,session,1,0).graph.inputs.some(i=>i.file==="added.ts"));
  rmSync(added);
  assert.ok(!parity(manifest,session,1,0).graph.inputs.some(i=>i.file==="added.ts"));
});
test("Python captures exact encoded bytes and invalidates symlink retargeting",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  const a=path.join(root,"a.py"),b=path.join(root,"b.py"),alias=path.join(root,"alias.py");
  writeFileSync(a,Buffer.from('# coding: latin-1\r\nname="caf\xe9"\r\n',"latin1"));
  writeFileSync(b,'name="other"\n');
  symlinkSync("a.py",alias);
  json(manifest,{schema:"gs-code/project-v1",provider:"python",target:".",options:{files:["alias.py"]}});
  const session=engine.createCaptureSession();
  const original=parity(manifest,session,1,0);
  assert.equal(original.sources.get("alias.py"),'# coding: latin-1\nname="café"\n');
  parity(manifest,session,0,1);
  rmSync(alias);symlinkSync("b.py",alias);
  assert.equal(parity(manifest,session,1,0).sources.get("alias.py"),'name="other"\n');
  parity(manifest,session,0,1);
});
test("untracked providers are never incorrectly reused",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  json(manifest,{schema:"gs-code/project-v1",provider:"third",target:"."});
  let count=0;
  const e=createEngine([{descriptor:{id:"third",version:"1",title:"Test",capabilities:[]},
    analyze(){count++;return {compiler:"1",configHash:digest(String(count)),inputs:[],nodes:[],edges:[],effects:[],boundaries:[],diagnostics:[]};}}]);
  const session=e.createCaptureSession();
  assert.equal(session.captureManifest(manifest).analysis.analyzed,1);
  assert.equal(session.captureManifest(manifest).analysis.analyzed,1);
  assert.equal(count,2);
});
test("observation log detects changing reads, missing inputs and replay errors",()=>{
  let value;
  const read=()=>value;
  const rec=recordObservations();
  assert.equal(rec.observe("read",[],read),undefined);
  const entries=rec.finish();
  assert.equal(observationsMatch(entries),true);
  value="created";
  assert.equal(observationsMatch(entries),false);
  rec.observe("read",[],read);
  assert.equal(rec.finish(),null);
  const invalid=recordObservations();
  let fail=false;
  invalid.observe("read",[],()=>{if(fail)throw Error("gone");return "value";});
  fail=true;
  assert.equal(observationsMatch(invalid.finish()),false);
});


test("TypeScript syntax reuse still rechecks changed types in unchanged TS and JavaScript consumers",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{strict:true,allowJs:true,checkJs:true,noEmit:true,module:"commonjs",types:[]},files:["value.ts","consumer.ts","legacy.js"]});
  const value=path.join(root,"value.ts");
  writeFileSync(value,"export const value: number=1;\n");
  writeFileSync(path.join(root,"consumer.ts"),'import {value} from "./value"; export const result=value; export const numeric:number=value;\n');
  writeFileSync(path.join(root,"legacy.js"),'import {value} from "./value"; export const legacy=value;\n');
  const session=engine.createCaptureSession();
  const first=parity(manifest,session,1,0);
  assert.equal(first.analysis.providerDetails[0].parsedProjectFiles,3);
  assert.equal(first.analysis.providerDetails[0].reuseMode,"cold");
  writeFileSync(value,'export const value: string="changed";\n');
  const second=parity(manifest,session,1,0),stats=second.analysis.providerDetails[0];
  assert.equal(stats.reuseMode,"syntax");
  assert.equal(stats.parsedProjectFiles,1);
  assert.equal(stats.reusedProjectFiles,2);
  assert.equal(second.graph.nodes.find(n=>n.name==="result").type,"string");
  assert.equal(second.graph.nodes.find(n=>n.name==="legacy").type,"string");
  assert.ok(second.graph.diagnostics.some(d=>d.code===2322&&d.file==="consumer.ts"));
  writeFileSync(value,"export const value: number=2;\n");
  const third=parity(manifest,session,1,0);
  assert.equal(third.analysis.providerDetails[0].reusedProjectFiles,2);
  assert.equal(third.graph.diagnostics.filter(d=>d.category==="Error").length,0);
  const cfg=path.join(root,"tsconfig.json"),data=JSON.parse(readFileSync(cfg,"utf8"));
  data.compilerOptions.strict=false;json(cfg,data);
  const reconfigured=parity(manifest,session,1,0);
  assert.equal(reconfigured.analysis.providerDetails[0].reuseMode,"cold");
  assert.equal(reconfigured.analysis.providerDetails[0].reusedProjectFiles,0);
});

test("TypeScript syntax reuse recalculates ambient type changes and new module resolution",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{strict:true,noEmit:true,module:"commonjs",types:[]},include:["*.ts"]});
  const main=path.join(root,"main.ts"),ambient=path.join(root,"ambient.d.ts");
  writeFileSync(main,"export const result=shared;\n");
  writeFileSync(ambient,"declare const shared: number;\n");
  const session=engine.createCaptureSession();
  parity(manifest,session,1,0);
  writeFileSync(ambient,"declare const shared: string;\n");
  const changed=parity(manifest,session,1,0);
  assert.equal(changed.analysis.providerDetails[0].reusedProjectFiles,1);
  assert.equal(changed.graph.nodes.find(n=>n.name==="result").type,"string");
  writeFileSync(main,'import {dependency} from "./new-dependency"; export const result=dependency;\n');
  const missing=parity(manifest,session,1,0);
  assert.ok(missing.graph.diagnostics.some(d=>d.code===2307));
  writeFileSync(path.join(root,"new-dependency.ts"),"export const dependency: boolean=true;\n");
  const resolved=parity(manifest,session,1,0);
  assert.equal(resolved.analysis.providerDetails[0].reuseMode,"cold");
  assert.equal(resolved.graph.nodes.find(n=>n.name==="result").type,"boolean");
  assert.ok(!resolved.graph.diagnostics.some(d=>d.code===2307));
});

test("immutable capture sessions share frozen graph records and retain mutable public capture parity",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{target:"ES2022",strict:true,types:[]},files:["a.ts","b.ts"]});
  const make=(prefix)=>Array.from({length:160},(_,i)=>"export function "+prefix+i+"(x:bigint){return x+"+i+"n;}").join("\n");
  const a=path.join(root,"a.ts");
  writeFileSync(a,make("a"));writeFileSync(path.join(root,"b.ts"),make("b"));
  const session=engine.createCaptureSession({immutableSnapshots:true});
  const first=session.captureManifest(manifest);
  assert.deepEqual({graph:first.graph,sources:first.sources},engine.captureManifest(manifest));
  assert.ok(Object.isFrozen(first.graph.nodes[0]));
  const unchanged=session.captureManifest(manifest);
  assert.equal(unchanged.graph,first.graph);
  assert.equal(unchanged.analysis.snapshotStorage.reusedSnapshot,true);
  assert.equal(unchanged.analysis.snapshotStorage.newRecords,0);
  unchanged.sources.clear();
  writeFileSync(a,make("a").replace("return x+12n","return x+99n"));
  const next=session.captureManifest(manifest);
  assert.notEqual(next.graph.snapshotHash,first.graph.snapshotHash);
  assert.deepEqual({graph:next.graph,sources:next.sources},engine.captureManifest(manifest));
  assert.ok(next.analysis.snapshotStorage.reusedRecords>0);
  const priorNodes=new Set(first.graph.nodes);
  assert.ok(next.graph.nodes.some(n=>priorNodes.has(n)));
  assert.equal(first.sources.size,2);
});

test("semantic fragments follow re-exports, import types and transitive compiler dependencies",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  const put=(name,text)=>writeFileSync(path.join(root,name),text);
  const files=["value.ts","barrel.ts","consumer.ts","type-consumer.ts","independent.ts","independent-user.ts"];
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},files});
  put("value.ts",'export const seed=1n; export function f(){return seed;}');
  put("barrel.ts",'export {f} from "./value.js";');
  put("consumer.ts",'import {f} from "./barrel.js"; export const result=f();');
  put("type-consumer.ts",'export function typed(x:ReturnType<typeof import("./value.js").f>){return x;}');
  put("independent.ts",'export function stable(x:bigint){return x+2n;}');
  put("independent-user.ts",'import {stable} from "./independent.js"; export function use(x:bigint){return stable(x);}');
  const session=engine.createCaptureSession({immutableSnapshots:true});
  const before=parity(manifest,session,1,0);
  put("value.ts",'export const seed="ready" as const; export function f(){return seed;}');
  const after=parity(manifest,session,1,0),details=after.analysis.providerDetails[0];
  assert.equal(details.semanticMode,"dependency-fragments");
  assert.equal(details.analyzedSemanticFiles,4);
  assert.equal(details.reusedSemanticFiles,2);
  assert.ok(details.reusedSemanticFlowPorts>0);
  assert.match(after.graph.nodes.find(n=>n.name==="result").type,/ready/);
  assert.match(after.graph.nodes.find(n=>n.name==="typed").type,/ready/);
  assert.notEqual(after.graph.snapshotHash,before.graph.snapshotHash);
  const oldStable=before.graph.nodes.find(n=>n.name==="stable");
  assert.deepEqual(after.graph.nodes.find(n=>n.name==="stable"),oldStable);
  const oldFlow=before.graph.flow.ports.filter(p=>p.file==="independent-user.ts");
  assert.deepEqual(after.graph.flow.ports.filter(p=>p.file==="independent-user.ts"),oldFlow);
  // Changes in the reverse direction invalidate only the independent cone.
  put("independent-user.ts",'import {stable} from "./independent.js"; export function use(x:bigint){return stable(x)+9n;}');
  const third=parity(manifest,session,1,0);
  assert.equal(third.analysis.providerDetails[0].analyzedSemanticFiles,1);
  assert.equal(third.analysis.providerDetails[0].reusedSemanticFiles,5);
});

test("semantic invalidation closes cycles and retains independent modules",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  const put=(name,text)=>writeFileSync(path.join(root,name),text);
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},files:["a.ts","b.ts","consumer.ts","independent.ts"]});
  const source='import {b} from "./b"; export function a(x:bigint):bigint{return x===0n?0n:b(x-1n);}';
  put("a.ts",source);
  put("b.ts",'import {a} from "./a"; export function b(x:bigint):bigint{return x===0n?0n:a(x-1n);}');
  put("consumer.ts",'import {a} from "./a"; export function run(x:bigint){return a(x);}');
  put("independent.ts",'export const unaffected=7n;');
  const session=engine.createCaptureSession();
  parity(manifest,session,1,0);
  put("a.ts",source.replace("?0n:", "?1n:"));
  const after=parity(manifest,session,1,0);
  assert.equal(after.analysis.providerDetails[0].analyzedSemanticFiles,3);
  assert.equal(after.analysis.providerDetails[0].reusedSemanticFiles,1);
});

test("global augmentation and its imported type changes invalidate every semantic fragment",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  const put=(name,text)=>writeFileSync(path.join(root,name),text);
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},files:["seed.ts","augment.ts","consumer.ts","independent.ts"]});
  put("seed.ts",'export type Mode="on";');
  put("augment.ts",'import type {Mode} from "./seed"; declare global {interface SharedConfig {mode:Mode;}} export {};');
  put("consumer.ts",'export function getMode(x:SharedConfig){return x.mode;}');
  put("independent.ts",'export function stable(x:number){return x+1;}');
  const session=engine.createCaptureSession();
  parity(manifest,session,1,0);
  put("seed.ts",'export type Mode="off";');
  const after=parity(manifest,session,1,0),details=after.analysis.providerDetails[0];
  assert.equal(details.reusedSemanticFiles,0);
  assert.equal(details.analyzedSemanticFiles,4);
  assert.ok(details.semanticReasons.includes("shared-compiler-domain-changed"));
  assert.match(after.graph.nodes.find(n=>n.name==="getMode").type,/off/);
});

test("module augmentation is shared even outside the direct consumer import graph",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  const put=(name,text)=>writeFileSync(path.join(root,name),text);
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},files:["types.ts","augment.ts","consumer.ts","independent.ts"]});
  put("types.ts",'export interface Item {id:bigint;}');
  put("augment.ts",'import "./types"; declare module "./types" {interface Item {extra:number;}}');
  put("consumer.ts",'import type {Item} from "./types"; export function readExtra(x:Item){return x.extra;}');
  put("independent.ts",'export const stable=3n;');
  const session=engine.createCaptureSession();
  parity(manifest,session,1,0);
  put("augment.ts",'import "./types"; declare module "./types" {interface Item {extra:string;}}');
  const after=parity(manifest,session,1,0),details=after.analysis.providerDetails[0];
  assert.equal(details.reusedSemanticFiles,0);
  assert.equal(details.analyzedSemanticFiles,4);
  assert.match(after.graph.nodes.find(n=>n.name==="readExtra").type,/=> string$/);
});

test("ordered fragment merge preserves canonical order and immutable evidence",()=>{
  const a=Object.freeze([{id:"a",evidence:["first"]},{id:"c",evidence:["third"]}]);
  const b=Object.freeze([{id:"b",evidence:["second"]},{id:"c",evidence:["fourth"]}]);
  const merge=(x,y)=>({id:x.id,evidence:[...x.evidence,...y.evidence]});
  assert.deepEqual(mergeOrderedRecordRuns([a,[],b],x=>x.id,merge),[
    {id:"a",evidence:["first"]},{id:"b",evidence:["second"]},
    {id:"c",evidence:["third","fourth"]}]);
  assert.deepEqual(a[1].evidence,["third"]);
  assert.throws(()=>mergeOrderedRecordRuns([a,b],x=>x.id),/Duplicate ordered record/);
  assert.throws(()=>mergeOrderedRecordRuns([[{id:"b"},{id:"a"}]],x=>x.id),/Unordered record run/);
});

test("canonical type observations remove checker-dependent union order without reordering ordered type constructs",()=>{
  const a='Set<"pos" | "stable-lending" | "stable-liquidity" | "rwa" | "directional" | "unsecured-credit" | "unknown">';
  const b='Set<"unknown" | "pos" | "rwa" | "stable-lending" | "stable-liquidity" | "directional" | "unsecured-credit">';
  assert.equal(canonicalTypeDisplay(a),canonicalTypeDisplay(b));
  assert.equal(canonicalTypeDisplay('readonly ("z" | "a" | "m")[]'),'readonly ("a" | "m" | "z")[]');
  assert.equal(canonicalTypeDisplay('(x: Z | A) => B | A'),'(x: A | Z) => A | B');
  assert.equal(canonicalTypeDisplay('[Z | A, B, A]'),'[A | Z, B, A]');
  assert.equal(canonicalTypeDisplay('Z & (B | A) & A'),'Z & (A | B) & A');
  assert.equal(canonicalTypeDisplay('{b: Z | A; a: "x|y"}'),'{b: A | Z; a: "x|y"}');
  assert.equal(canonicalTypeDisplay('"literal | pipe"'),'"literal | pipe"');
  assert.equal(canonicalTypeDisplay('T extends Z | A ? C | B : F | E'),'T extends A | Z ? B | C : E | F');
  assert.equal(canonicalTypeDisplay(canonicalTypeDisplay(a)),canonicalTypeDisplay(a));
});

test("changing an independent declaration cannot change the fingerprint through union allocation order",t=>{
  const root=temp(t),manifest=path.join(root,"gs-code.json");
  const put=(name,text)=>writeFileSync(path.join(root,name),text);
  json(manifest,{schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"});
  json(path.join(root,"tsconfig.json"),{compilerOptions:{strict:true,target:"ES2022",module:"ESNext",moduleResolution:"Bundler",types:[]},files:["first.ts","later.ts"]});
  put("first.ts",'export const values=["unknown","pos","rwa"] as const;');
  put("later.ts",'export type Mode="pos"|"stable-lending"|"rwa"|"unknown"; export function get(x:Mode){return x;}');
  const session=engine.createCaptureSession();
  const before=parity(manifest,session,1,0);
  put("first.ts",'export const values=["rwa","pos","unknown"] as const;');
  const after=parity(manifest,session,1,0);
  assert.equal(after.analysis.providerDetails[0].reusedSemanticFiles,1);
  const old=before.graph.nodes.find(n=>n.name==="get"),next=after.graph.nodes.find(n=>n.name==="get");
  assert.equal(old.type,next.type);
});

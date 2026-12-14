import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {engine} from "../src/graph.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {canonical} from "../src/snapshot.mjs";

const put=(root,file,text)=>writeFileSync(path.join(root,file),text);
function fixture(t,files,compilerOptions={}){
  const root=mkdtempSync(path.join(tmpdir(),"gs-ts-diagnostics-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const manifest=path.join(root,"gs-code.json");
  put(root,"gs-code.json",JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
  put(root,"tsconfig.json",JSON.stringify({compilerOptions:{target:"ES2022",strict:true,module:"ESNext",moduleResolution:"Bundler",types:[],
    ...compilerOptions},files:Object.keys(files)}));
  for(const [file,text] of Object.entries(files))put(root,file,text);
  return {root,manifest};
}
function compareResident(session,manifest){
  const result=session.captureManifest(manifest),cold=engine.captureManifest(manifest);
  assert.equal(result.graph.snapshotHash,cold.graph.snapshotHash);
  assert.deepEqual(result.graph.diagnostics,cold.graph.diagnostics);
  assert.deepEqual(result.graph.interfaces,cold.graph.interfaces);
  return {graph:result.graph,stats:result.analysis.providerDetails[0]};
}
function compareDurable(manifest,db){
  const store=openSnapshotStore(db);
  try{
    const session=engine.createCaptureSession({identity:"fragment",immutableSnapshots:true,snapshotStore:store});
    const result=session.captureAccess(manifest),reads=store.stats().objectsRead;
    const cold=engine.captureManifest(manifest,{identity:"fragment"});
    assert.equal(result.access.snapshotHash,cold.graph.snapshotHash);
    assert.deepEqual(canonical(result.access.all("diagnostics")),canonical(cold.graph.diagnostics));
    assert.deepEqual(canonical(result.access.all("interfaces.facts")),canonical(cold.graph.interfaces.facts));
    return {graph:cold.graph,stats:result.analysis.providerDetails[0],reads,storage:result.analysis.persistentSnapshot};
  }finally{store.close();}
}

test("resident diagnostic certificates reuse only dependency-clean empty results and preserve positive diagnostics",t=>{
  const {root,manifest}=fixture(t,{
    "value.ts":"export const seed: number=1;",
    "barrel.ts":'export {seed} from "./value";',
    "consumer.ts":'import {seed} from "./barrel"; export const n:number=seed;',
    "stable.ts":"export const stable=2;",
    "leaf.ts":"export function leaf(x:number){return x+1;}"
  },{noUnusedLocals:true,noUnusedParameters:true,declaration:true});
  const session=engine.createCaptureSession();
  const first=compareResident(session,manifest);
  assert.equal(first.stats.semanticDiagnosticMode,"full");
  assert.equal(first.stats.checkedDiagnosticFiles,first.graph.inputs.length);
  assert.equal(first.graph.diagnostics.length,0);
  put(root,"leaf.ts","export function leaf(x:number){return x+2;}");
  const edited=compareResident(session,manifest);
  assert.equal(edited.stats.semanticDiagnosticMode,"dependency-empty-reuse");
  assert.equal(edited.stats.checkedDiagnosticFiles,1);
  assert.equal(edited.stats.reusedDiagnosticFiles,edited.graph.inputs.length-1);
  put(root,"value.ts",'export const seed: string="bad";');
  const error=compareResident(session,manifest);
  assert.equal(error.stats.semanticDiagnosticMode,"full");
  assert.equal(error.stats.semanticDiagnosticFallback,true);
  assert.equal(error.stats.reusedDiagnosticFiles,0);
  assert.ok(error.graph.diagnostics.some(d=>d.code===2322&&d.file==="consumer.ts"));
  put(root,"consumer.ts",'import {seed} from "./barrel"; export const n:string=seed;');
  const fixed=compareResident(session,manifest);
  assert.equal(fixed.graph.diagnostics.length,0);
  assert.equal(fixed.stats.semanticDiagnosticMode,"dependency-empty-reuse");
  assert.equal(fixed.stats.checkedDiagnosticFiles,1);
});

test("durable diagnostics reuse includes compiler libraries but invalidates global and external type changes",t=>{
  const {root,manifest}=fixture(t,{
    "shared.d.ts":"declare const gsFixtureGlobal:number;",
    "a.ts":"export const a:number=gsFixtureGlobal;",
    "b.ts":"export function b(n:number){return n+1;}",
    "c.ts":'import {b} from "./b"; export const c=b(1);'
  },{skipLibCheck:true});
  const db=path.join(root,"capture.db");
  compareDurable(manifest,db);
  put(root,"b.ts","export function b(n:number){return n+2;}");
  const next=compareDurable(manifest,db);
  assert.equal(next.stats.semanticDiagnosticMode,"dependency-empty-reuse");
  assert.equal(next.stats.checkedDiagnosticFiles,2);
  assert.equal(next.stats.reusedDiagnosticFiles,next.graph.inputs.length-2);
  assert.equal(next.storage.reusedFragments,1);
  assert.equal(next.reads,2);
  put(root,"shared.d.ts","declare const gsFixtureGlobal:string;");
  const global=compareDurable(manifest,db);
  assert.equal(global.stats.semanticDiagnosticMode,"full");
  assert.equal(global.stats.reusedDiagnosticFiles,0);
  assert.equal(global.stats.checkedDiagnosticFiles,global.graph.inputs.length);
  assert.ok(global.graph.diagnostics.some(d=>d.code===2322&&d.file==="a.ts"));
});

test("syntax and declaration diagnostics stay live and an unused expect-error triggers a full semantic phase",t=>{
  const {root,manifest}=fixture(t,{
    "a.ts":"export const a:number=1;",
    "b.ts":"export const b=2;",
    "c.ts":"export const c=3;"
  },{declaration:true,isolatedDeclarations:true});
  const session=engine.createCaptureSession();
  compareResident(session,manifest);
  put(root,"b.ts","// @ts-expect-error\nexport const b:number=2;");
  const error=compareResident(session,manifest);
  assert.ok(error.graph.diagnostics.some(d=>d.code===2578));
  assert.equal(error.stats.semanticDiagnosticFallback,true);
  put(root,"b.ts","export const b:number=;");
  const syntax=compareResident(session,manifest);
  assert.ok(syntax.graph.diagnostics.some(d=>d.category==="Error"));
  put(root,"b.ts","export const b:number=2;");
  assert.equal(compareResident(session,manifest).graph.diagnostics.length,0);
});

test("HTTP candidate indexing avoids unrelated checker bindings and preserves escaped fetch, scopes and response shapes",t=>{
  const {root,manifest}=fixture(t,{
    "routes.ts":String.raw`export async function request(){
      const response=await f\u0065tch("/one");
      const noise=2;
      const data=(await response.json()) as { amount:number; ok?:boolean };
      return data;
    }
    export async function direct(){
      return (await (await fetch("/two", {method:"POST"})).json()) as { name:string };
    }
    export function local(){
      const fetch=(p:string)=>p;
      return fetch("/not-platform");
    }`,
    "irrelevant.ts":Array.from({length:100},(_,i)=>"export const n"+i+"="+i+";").join("\n"),
    "no-http.ts":"export function increment(x:number){return x+1;}"
  });
  const session=engine.createCaptureSession(),first=compareResident(session,manifest);
  const facts=first.graph.interfaces.facts;
  assert.equal(facts.length,2);
  const one=facts.find(f=>f.address==="/one"),two=facts.find(f=>f.address==="/two");
  assert.equal(one.method,"GET");assert.equal(two.method,"POST");
  assert.ok(one.responsePort&&two.responsePort);
  assert.deepEqual(one.responseShapes.objects[0].fields,[{name:"amount",required:true,type:"number"},{name:"ok",required:false,type:"unknown"}]);
  assert.deepEqual(two.responseShapes.objects[0].fields,[{name:"name",required:true,type:"string"}]);
  assert.equal(first.stats.httpFetchCandidates,3);
  assert.equal(first.stats.httpJsonCandidates,2);
  assert.ok(first.stats.httpConstCandidates>100);
  assert.equal(first.stats.httpBindingQueries,1);
  put(root,"no-http.ts","export function increment(x:number){return x+2;}");
  const edited=compareResident(session,manifest);
  assert.deepEqual(edited.graph.interfaces,first.graph.interfaces);
  assert.equal(edited.stats.httpBindingQueries,1);
  const db=path.join(root,"capture.db");
  compareDurable(manifest,db);
  put(root,"no-http.ts","export function increment(x:number){return x+3;}");
  const durable=compareDurable(manifest,db);
  assert.deepEqual(durable.graph.interfaces,first.graph.interfaces);
  assert.equal(durable.stats.httpBindingQueries,1);
});

test("global HTTP response binding across files retains compiler symbol identity and source order",t=>{
  const {root,manifest}=fixture(t,{
    "shared.ts":'const gsFixtureResponse=fetch("/global");',
    "shape.ts":'async function gsFixtureRead(){return (await (await gsFixtureResponse).json()) as {count:number};}',
    "stable.ts":"export const gsFixtureStable=1;"
  });
  const session=engine.createCaptureSession(),first=compareResident(session,manifest);
  assert.equal(first.graph.interfaces.facts.length,1);
  assert.equal(first.graph.interfaces.facts[0].responseShapes.objects[0].fields[0].name,"count");
  put(root,"stable.ts","export const gsFixtureStable=2;");
  const updated=compareResident(session,manifest);
  assert.deepEqual(updated.graph.interfaces,first.graph.interfaces);
});

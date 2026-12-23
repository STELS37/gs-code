import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,readFileSync,rmSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {engine} from "../src/graph.mjs";
import {createEngine} from "../src/engine.mjs";
import {typescriptProvider} from "../src/adapters/typescript.mjs";
import {openSnapshotStore} from "../src/snapshot-store.mjs";
import {createObservationEpoch,recordObservations,observationsMatch,restoreObservations} from "../src/observations.mjs";
import {captureKey} from "../src/capture-receipt.mjs";

function fixture(t,files,options={}){
  const root=mkdtempSync(path.join(tmpdir(),"gs-observation-epoch-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const m=path.join(root,"gs-code.json");
  writeFileSync(m,JSON.stringify({schema:"gs-code/project-v1",provider:"typescript",target:"tsconfig.json"}));
  writeFileSync(path.join(root,"tsconfig.json"),JSON.stringify({compilerOptions:{target:"ES2022",strict:true,module:"ESNext",moduleResolution:"Bundler",types:[],...options},files:Object.keys(files)}));
  for(const [file,text] of Object.entries(files)){
    const target=path.join(root,file);mkdirSync(path.dirname(target),{recursive:true});writeFileSync(target,text);
  }
  return {root,m,db:path.join(root,"snapshot.db")};
}
const capture=(store,analysisEngine=engine)=>analysisEngine.createCaptureSession({identity:"fragment",immutableSnapshots:true,snapshotStore:store});
function parity(m,result){
  const cold=engine.captureManifest(m,{identity:"fragment"});
  assert.equal(result.access.snapshotHash,cold.graph.snapshotHash);
  return cold.graph;
}
test("observation epoch reads exact arguments once, detaches mutable values, and detects changes at verification",()=>{
  const epoch=createObservationEpoch();
  let calls=0,values=["one","two"];
  const read=(a,b)=>{calls++;return [a===undefined?"undefined":a===null?"null":Object.is(a,-0)?"-0":String(a),...Object.keys(b),...values];};
  const args=[undefined,{b:1,a:2}];
  try{
    const r=recordObservations(epoch),first=r.observe("read",args,read);
    first[0]="mutated";
    assert.deepEqual(r.observe("read",args,read),["undefined","b","a","one","two"]);
    assert.equal(calls,1);
    assert.ok(observationsMatch(r.finish(),undefined,epoch));
    assert.equal(calls,1);
    for(const a of [null,-0,0])r.observe("read",[a,args[1]],read);
    r.observe("read",[undefined,{a:2,b:1}],read);
    assert.equal(calls,5);
    assert.equal(epoch.stats().reusedReads,2);
    values=["changed"];
    assert.equal(epoch.verify(),false);
    assert.equal(epoch.stats().verificationReads,1);
  }finally{epoch.close();}
  assert.throws(()=>epoch.sample(read,args),/closed/);
});
test("observation inheritance is all-or-nothing and preserves negative results",()=>{
  let present=false;
  const exists=()=>present,read=()=>["unchanged"],old=recordObservations();
  old.observe("read",[],read);old.observe("exists",["new.ts"],exists);
  const epoch=createObservationEpoch(),next=recordObservations(epoch);
  try{
    present=true;
    assert.equal(next.inherit(old.finish()),false);
    assert.equal(next.finish(),null);
  }finally{epoch.close();}
  present=false;
  const fresh=createObservationEpoch(),accepted=recordObservations(fresh);
  try{
    assert.equal(accepted.inherit(old.finish()),true);
    assert.deepEqual(accepted.finish().map(e=>e.hash),old.finish().map(e=>e.hash));
    assert.equal(accepted.observe("exists",["new.ts"],exists),false);
    present=true;
    assert.equal(fresh.verify(),false);
  }finally{fresh.close();}
});
test("resident compiler reuses program structure and carries negative resolution observations through later edits",t=>{
  const {root,m,db}=fixture(t,{
    "main.ts":'import {value} from "./not-yet"; export const result=value;',
    "stable.ts":"export const stable=1;",
    "leaf.ts":"export function leaf(n:number){return n+1;}"
  });
  const store=openSnapshotStore(db);
  try{
    const session=capture(store),initial=session.captureAccess(m);
    assert.ok(parity(m,initial).diagnostics.some(d=>d.code===2307));
    const getMissing=()=>restoreObservations(store.readCapture(captureKey(m,"fragment")).receipt.components[0].observations,
      typescriptProvider.persistentReaders).filter(e=>e.name==="ts.fileExists"&&String(e.args[0]).includes("not-yet"));
    const missing=getMissing();
    assert.ok(missing.length>0);
    for(const n of [2,3]){
      writeFileSync(path.join(root,"leaf.ts"),"export function leaf(n:number){return n+"+n+";}");
      const changed=session.captureAccess(m),d=changed.analysis.providerDetails[0];
      parity(m,changed);
      assert.equal(d.parsedProjectFiles,1);
      assert.equal(d.compilerProgramReuse,"complete");
      assert.ok(changed.analysis.persistentCapture.observations.reusedReads>0);
      assert.ok(getMissing().length>=missing.length);
    }
    writeFileSync(path.join(root,"not-yet.ts"),"export const value=17n;");
    const resolved=session.captureAccess(m),g=parity(m,resolved);
    assert.equal(resolved.analysis.providerDetails[0].compilerProgramReuse,"none");
    assert.ok(!g.diagnostics.some(d=>d.code===2307));
    assert.equal(g.nodes.find(n=>n.name==="result").type,"17n");
    rmSync(path.join(root,"not-yet.ts"));
    const removed=session.captureAccess(m);
    assert.ok(parity(m,removed).diagnostics.some(d=>d.code===2307));
  }finally{store.close();}
});
test("program reuse preserves diagnostics when global declarations and module augmentations change",t=>{
  const {root,m,db}=fixture(t,{
    "global.d.ts":"declare const gsEpochValue:number;",
    "entry.ts":'import {value} from "./value"; export const a:number=gsEpochValue; export const result=value;',
    "value.ts":"export const value=1;",
    "stable.ts":"export const stable=2;"
  });
  const store=openSnapshotStore(db);
  try{
    const session=capture(store);parity(m,session.captureAccess(m));
    writeFileSync(path.join(root,"global.d.ts"),"declare const gsEpochValue:string;");
    const changed=session.captureAccess(m),g=parity(m,changed);
    assert.ok(g.diagnostics.some(d=>d.code===2322&&d.file==="entry.ts"));
    assert.equal(changed.analysis.providerDetails[0].reusedSemanticFiles,0);
    writeFileSync(path.join(root,"value.ts"),'declare global {interface GsEpochGlobal {n:string;}} export const value="ready";');
    const augmented=session.captureAccess(m);
    parity(m,augmented);
    assert.equal(augmented.analysis.providerDetails[0].reusedSemanticFiles,0);
    writeFileSync(path.join(root,"global.d.ts"),"declare const gsEpochValue:number;");
    const fixed=session.captureAccess(m);
    assert.equal(parity(m,fixed).diagnostics.length,0);
  }finally{store.close();}
});
test("a source changed during memoized analysis triggers a fresh capture before publication",t=>{
  const {root,m,db}=fixture(t,{"main.ts":"export const a=1;","stable.ts":"export const stable=2;"});
  const file=path.join(root,"main.ts");
  let mutate=false,calls=0;
  const wrapped={...typescriptProvider,analyze(config,options,context){
    calls++;
    // Force two consumers to see the same observed value during this
    // analysis. The actual adapter also reads this source file.
    context.observe("ts.readFile",[file],typescriptProvider.persistentReaders["ts.readFile"]);
    const result=typescriptProvider.analyze(config,options,context);
    if(mutate){mutate=false;writeFileSync(file,"export const a=300;");}
    return result;
  }};
  const store=openSnapshotStore(db);
  try{
    const session=capture(store,createEngine([wrapped])),first=session.captureAccess(m);
    parity(m,first);
    writeFileSync(file,"export const a=200;");mutate=true;
    const result=session.captureAccess(m);
    assert.equal(result.analysis.persistentCapture.retry,"observation-changed-during-capture");
    assert.equal(calls,3);
    assert.equal(result.access.source("main.ts"),"export const a=300;");
    assert.equal(parity(m,result).nodes.find(n=>n.name==="a").type,"300");
    assert.equal(store.open(first.access.snapshotHash).source("main.ts"),"export const a=1;");
  }finally{store.close();}
});

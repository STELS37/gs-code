import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {performance} from "node:perf_hooks";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeMachine} from "../src/native-machine.mjs";
import {verifyNativeMachine} from "../src/native-machine-verify.mjs";
import {machineTimingContextFor,machineTimingBody,benchmarkMachine,selectConfirmedMachineTiming} from "../src/native-machine-feedback.mjs";
import {openEvolutionStore,portableEvolutionKind,writeEvolutionCatalog} from "../src/evolution.mjs";
import {digest} from "../src/snapshot.mjs";

const supported=process.platform==="linux"&&process.arch==="x64"&&spawnSync("gcc",["--version"]).status===0,
  source="fn f(x:int,y:int,m:int)->int requires x>=-1000 && x<=1000 && y>=-1000 && y<=1000 && m>=-10 && m<=10 = m==0?0:m<1?(x+y)*(x+y)+x:m<2?x*x+2*x*y+y*y+y:m<3?x*x+y*y+2*y*x-1:(y+x)*(x+y)+2;",
  renamed="fn other(n:int)->int=n+1; "+source.replace("fn f(","fn delta(").replace(/\bx\b/g,"a").replace(/\by\b/g,"b").replace(/\bm\b/g,"mode"),
  p=compileNative(source),q=compileNative(renamed);
const raw=a=>Buffer.from(a.hex,"hex");
function dir(t){
  const root=mkdtempSync(join(tmpdir(),"gs-machine-feedback-test-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
}

test("machine measurement selection requires independent confirmation, not a lucky first corpus",()=>{
  const row=(id,n)=>({id,penalty:0,times:Array(9).fill(n)});
  let r=selectConfirmedMachineTiming([[row("base",100),row("lucky",50),row("stable",85)],
    [row("base",100),row("lucky",130),row("stable",90)]],"base");
  assert.equal(r.selected.id,"stable");
  r=selectConfirmedMachineTiming([[row("base",100),row("lucky",50),row("small",96)],
    [row("base",100),row("lucky",100),row("small",96)]],"base");
  assert.equal(r.selected.id,"base");
});

test("machine timing context is positional and distinguishes contracts and explicit target policies",{skip:!supported},()=>{
  const a=machineTimingContextFor(p,"f"),b=machineTimingContextFor(q,"delta");
  assert.equal(a.key,b.key);
  assert.notEqual(a.key,machineTimingContextFor(compileNative(source.replaceAll("1000","999")),"f").key);
  assert.equal(machineTimingContextFor(p,"f",{target:"armv7m-thumb"}),undefined);
  assert.equal(machineTimingContextFor(p,"f",{objective:"size"}),undefined);
  assert.equal(machineTimingContextFor(p,"f",{optimize:false}),undefined);
  assert.equal(machineTimingContextFor(p,"f",{wordWidth:64}),undefined);
});

test("candidate discovery exposes only distinct independently verified bytes from a single extraction",{skip:!supported},()=>{
  let candidates;
  const r=compileNativeMachine(p,"f",{collectCandidates:rows=>{candidates=rows;}});
  assert.equal(candidates[0].codeHash,r.codeHash);
  assert.ok(candidates.length>=2&&candidates.length<=6);
  assert.equal(new Set(candidates.map(a=>a.codeHash)).size,candidates.length);
  for(const a of candidates){
    const e=verifyNativeMachine(p,"f",raw(a),{width:a.width,interpretation:a.interpretation});
    assert.equal(e.codeHash,a.codeHash);assert.equal(e.instructions,a.instructions);
    assert.equal(e.stackBytes,a.stackBytes);
  }
});

test("local machine receipts coalesce, survive reopening, refine renamed programs, and cannot inject corrupted bytes",{skip:!supported,timeout:30000},async t=>{
  const root=dir(t),proofCacheDir=join(root,"proof"),store=openEvolutionStore(root),peer=openEvolutionStore(root),
    options={proofCacheDir,expectedCalls:100000000};
  const deferred=await store.tuneMachine({program:p,functionName:"f",expectedCalls:0});
  assert.equal(deferred.status,"deferred");assert.equal(store.find({kind:"timing"}).total,0);
  const [one,two]=await Promise.all([store.tuneMachine({program:p,functionName:"f",...options}),
    peer.tuneMachine({program:q,functionName:"delta",...options})]);
  assert.equal(one.status,"measured",one.reason);assert.equal(two.status,"measured",two.reason);
  assert.equal(one.record.id,two.record.id);assert.equal(Number(one.reused)+Number(two.reused),1);
  const record=one.record,b=record.body,selected=b.measurements.find(m=>m.plan===b.selected);
  assert.equal(b.samples,512);assert.equal(b.repeats,9);assert.equal(b.artifact.codeHash,b.selected);
  assert.ok(machineTimingBody.safeParse(b).success);
  if(b.outcome==="improved")assert.ok(Math.max(selected.upperRatioBps,selected.confirmationUpperRatioBps)<=9500);
  assert.equal(store.find({kind:"timing"}).total,1);
  assert.equal(portableEvolutionKind(record.kind),false);
  const reopened=openEvolutionStore(root),lookup=reopened.machineFeedback(),revision=reopened.find({limit:0}).revision;
  const prior=await reopened.tuneMachine({program:q,functionName:"delta",...options});
  assert.equal(prior.reused,true);assert.equal(prior.record.id,record.id);
  assert.equal(reopened.find({limit:0}).revision,revision);
  const compiled=compileNativeMachine(q,"delta",{machineFeedback:lookup,proofCacheDir});
  assert.equal(compiled.selection.timing.receipt,record.id);
  assert.equal(compiled.codeHash,b.selected);assert.equal(compiled.evidence.semanticHash,q.semanticHash);
  assert.equal(compiled.symbol,"gs_machine_delta");
  const again=compileNativeMachine(q,"delta",{machineFeedback:lookup,proofCacheDir});
  assert.equal(again.evidence.cacheStatus,"hit");
  assert.equal(compileNativeMachine(q,"delta",{machineFeedback:lookup,objective:"size"}).selection.timing,undefined);
  assert.equal(compileNativeMachine(q,"delta",{machineFeedback:lookup,optimize:false}).selection.timing,undefined);
  const changed=compileNative(source.replaceAll("1000","999"));
  assert.equal(compileNativeMachine(changed,"f",{machineFeedback:()=>record}).selection.timing,undefined);
  // Recompute all hashes/IDs in a tampered receipt, so the schema alone
  // accepts it. Independent byte refinement must still reject the code.
  const bad=structuredClone(record),bytes=raw(bad.body.artifact),old=bad.body.selected;
  bytes[0]=0xcc;const hash=digest(bytes);
  bad.body.artifact.hex=bytes.toString("hex");bad.body.artifact.codeHash=hash;bad.body.selected=hash;
  if(bad.body.incumbent===old)bad.body.incumbent=hash;
  bad.body.measurements.find(m=>m.plan===old).plan=hash;
  assert.ok(machineTimingBody.safeParse(bad.body).success);
  const rejected=compileNativeMachine(q,"delta",{machineFeedback:()=>bad});
  assert.equal(rejected.selection.timing,undefined);assert.notEqual(rejected.codeHash,hash);
  const remote=openEvolutionStore(join(root,"peer"));
  await assert.rejects(remote.importBundle({schema:"gs-code/evolution-bundle-v1",records:[record]}),/local research signals/);
  assert.throws(()=>writeEvolutionCatalog(join(root,"catalog"),{schema:"gs-code/evolution-bundle-v1",records:[record]}),/local research signals/);
  const fresh=await reopened.tuneMachine({program:p,functionName:"f",...options,fresh:true});
  assert.equal(fresh.status,"measured");assert.equal(fresh.reused,false);
  assert.notEqual(fresh.record.id,record.id);assert.equal(lookup(b.key).id,record.id);
  assert.equal(reopened.machineFeedback()(b.key).id,fresh.record.id);
  t.diagnostic(JSON.stringify({candidates:b.measurements.length,outcome:b.outcome,receipt:record.id,samples:b.samples,economics:one.economics}));
});

test("actual machine timing handles lowered exact recurrence boundaries without running the original loop",{skip:!supported,timeout:30000},t=>{
  const program=compileNative(readFileSync(new URL("../examples/native-control-cycle.gs",import.meta.url),"utf8")),
    r=benchmarkMachine(program,"event_threshold");
  assert.equal(r.status,"measured",r.reason);
  assert.equal(r.body.samples,512);
  const machine=compileNativeMachine(program,"event_threshold",{machineFeedback:key=>key===r.body.key?{id:"local",body:r.body}:undefined});
  assert.equal(machine.evidence.status,"verified");assert.equal(machine.codeHash,r.body.selected);
  assert.equal(machine.evidence.recurrences.steps[0].representation,"proved-dynamic-event-composition");
  t.diagnostic(JSON.stringify({outcome:r.body.outcome,elapsedMs:r.body.elapsedMs,candidates:r.body.measurements.length}));
});

test("CLI uses the same local receipt and authenticated proof in a new process",{skip:!supported,timeout:30000},t=>{
  const root=dir(t),args=["src/cli.mjs","native-machine","examples/native-control-cycle.gs","shared_product","--evolution-store",root,"--proof-cache",join(root,"proof")],
    execute=more=>{
      const r=spawnSync(process.execPath,[...args,...more],{encoding:"utf8",timeout:20000,maxBuffer:1024*1024});
      assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
    };
  const measured=execute(["--tune-machine","--expected-calls","100000000"]);
  assert.equal(measured.timing.status,"measured",measured.timing.reason);
  const again=execute([]);
  assert.equal(again.codeHash,measured.codeHash);
  assert.equal(again.selection.timing.receipt,measured.timing.record.id);
  assert.equal(again.evidence.cacheStatus,"hit");
  const repeated=execute(["--tune-machine"]);
  assert.equal(repeated.timing.reused,true);
  assert.equal(openEvolutionStore(root).find({kind:"timing"}).total,1);
});

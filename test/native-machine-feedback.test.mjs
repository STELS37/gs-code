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
import {machineTimingContextFor,machineTimingBody,benchmarkMachine,selectConfirmedMachineTiming,createMachineEconomyIndex,guideMachineNominees} from "../src/native-machine-feedback.mjs";
import {openEvolutionStore,portableEvolutionKind,writeEvolutionCatalog} from "../src/evolution.mjs";
import {digest,hashObject} from "../src/snapshot.mjs";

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

const familySource=(constant,factored=false)=>compileNative(
  "fn f(x:int,y:int)->int requires x>=-100 && x<=100 && y>=-100 && y<=100 = "+
  (factored?"(x+y)*(x+y)":"x*x+2*x*y+y*y")+"+"+constant+";");

test("exact machine identities normalize algebra without conflating cost-related computations",{skip:!supported},()=>{
  const a=machineTimingContextFor(familySource(11),"f"),b=machineTimingContextFor(familySource(11,true),"f"),
    c=machineTimingContextFor(familySource(13),"f");
  assert.deepEqual(a,b);
  assert.equal(a.family,c.family);assert.notEqual(a.computation,c.computation);assert.notEqual(a.key,c.key);
  assert.notEqual(a.family,machineTimingContextFor(familySource(128),"f").family);
  const condition=machineTimingContextFor(p,"f"),rewritten=compileNative(source.replace("(x+y)*(x+y)+x","x*x+2*x*y+y*y+x"));
  assert.deepEqual(condition,machineTimingContextFor(rewritten,"f"));
  assert.notEqual(condition.family,machineTimingContextFor(compileNative(source.replace("m<2","m<3")),"f").family);
  assert.notEqual(condition.family,machineTimingContextFor(compileNative(source.replaceAll("1000","999")),"f").family);
});

test("family evidence deduplicates computations, replaces old contexts, and preserves exploration on conflicting leads",()=>{
  // Synthetic timing ratios exercise indexing and nomination only.
  // Actual machine performance is measured in the following test.
  const key=x=>hashObject(["machine-family-test",x]),
    context={family:key("family"),environment:key("environment"),computation:key("new")},
    base={shape:key("base")},candidates=["a","b","c","d","e"].map(x=>({shape:key(x)})),
    index=createMachineEconomyIndex();
  function receipt(caseName,variant,upper){
    const shape=candidates[0].shape;
    return {id:key([caseName,variant,upper]),body:{...context,key:key([caseName,variant]),computation:key(caseName),
      incumbent:key("base-code"),measurements:[
        {plan:key("base-code"),shape:base.shape,lowerPs:100,upperRatioBps:10000,confirmationUpperRatioBps:10000},
        {plan:key("alt-code"),shape,lowerPs:80,upperRatioBps:upper,confirmationUpperRatioBps:upper}
      ],elapsedMs:10,samples:512,repeats:9}};
  }
  const choose=()=>guideMachineNominees(context,base,candidates,index.lookup);
  index.add(receipt("first",1,9000));index.add(receipt("first",2,8900));
  assert.equal(choose().nominees.length,5);
  index.add(receipt("second",1,9200));
  let r=choose();assert.equal(r.nominees.length,2);assert.equal(r.nominees[0],candidates[0]);
  assert.equal(r.guidance.relatedComputations,2);assert.equal(r.guidance.nominees,6);
  // Replacing a context removes its old evidence; the more pessimistic
  // ratio of another rule snapshot is not hidden by a faster receipt.
  index.add(receipt("second",1,12000));
  assert.equal(choose().nominees.length,5);
  index.add(receipt("second",1,9200));
  index.add(receipt("first",2,13000));
  assert.equal(choose().nominees.length,5);
  assert.equal(guideMachineNominees({...context,environment:key("other-env")},base,candidates,index.lookup).guidance,undefined);
});

test("actual journal-guided machine experiments learn a distinct computation family and reprove algebraic artifact reuse",{skip:!supported,timeout:30000},async t=>{
  const root=dir(t),store=openEvolutionStore(root);
  const training=[];
  for(const n of [11,13]){
    const result=await store.tuneMachine({program:familySource(n),functionName:"f"});
    assert.equal(result.status,"measured",result.reason);assert.equal(result.reused,false);
    assert.equal(result.record.body.measurements.length,6);assert.equal(result.record.body.guidance,undefined);
    training.push(result.record);
  }
  assert.equal(training[0].body.family,training[1].body.family);
  assert.notEqual(training[0].body.computation,training[1].body.computation);
  const reopened=openEvolutionStore(root),third=familySource(17),learned=await reopened.tuneMachine({program:third,functionName:"f"});
  assert.equal(learned.status,"measured",learned.reason);assert.equal(learned.reused,false);
  const body=learned.record.body;
  assert.equal(body.guidance.mode,"recipe-replay");assert.equal(body.guidance.nominees,6);
  assert.equal(body.construction.mode,"recipe-replay");
  assert.equal(body.construction.schedules,3);
  assert.equal(body.construction.layouts,0);
  assert.ok(training.every(r=>r.body.construction.schedules>body.construction.schedules));
  assert.equal(body.guidance.measured,3);assert.equal(body.guidance.relatedComputations,2);
  assert.deepEqual(body.guidance.receipts,training.map(r=>r.id).sort());
  assert.equal(body.measurements.length,3);
  // Old machine receipts remain readable after the additive schema
  // extension; they lack family provenance and cannot guide a trial.
  const legacy=structuredClone(training[0].body);
  delete legacy.family;delete legacy.artifact.shape;delete legacy.artifact.recipe;delete legacy.construction;
  for(const m of legacy.measurements){delete m.shape;delete m.recipe;}
  assert.ok(machineTimingBody.safeParse(legacy).success);
  const equivalent=familySource(11,true),restored=compileNativeMachine(equivalent,"f",{machineFeedback:reopened.machineFeedback()});
  assert.equal(restored.selection.timing.receipt,training[0].id);
  assert.equal(restored.evidence.semanticHash,equivalent.semanticHash);
  assert.equal(verifyNativeMachine(equivalent,"f",raw(restored),{width:restored.evidence.width,interpretation:restored.evidence.interpretation}).status,"verified");
  const fresh=await reopened.tuneMachine({program:third,functionName:"f",fresh:true});
  assert.equal(fresh.status,"measured");assert.equal(fresh.record.body.guidance,undefined);
  assert.equal(fresh.record.body.measurements.length,6);
  assert.equal(fresh.record.body.construction.mode,"search");
  assert.ok(fresh.record.body.construction.schedules>body.construction.schedules);
  t.diagnostic(JSON.stringify({trainingMs:training.map(r=>r.body.elapsedMs),guidedMs:body.elapsedMs,
    freshMs:fresh.record.body.elapsedMs,guidedCandidates:body.measurements.length,freshCandidates:fresh.record.body.measurements.length}));
});

test("recipe replay uses fresh operands and falls back on changed construction",{skip:!supported},()=>{
  const first=familySource(11),next=familySource(13);let prior,full;
  compileNativeMachine(first,"f",{collectCandidates:rows=>{prior=rows;}});
  const reference=compileNativeMachine(next,"f",{collectCandidates:rows=>{full=rows;}});
  const recipes=prior.slice(0,3).map(({shape,recipe})=>({shape,recipe})),
    guidance={mode:"recipe-replay",nominees:6,relatedComputations:2,receipts:[]};
  let reconstructed,work;
  const result=compileNativeMachine(next,"f",{replayRecipes:{recipes,guidance},
    collectCandidates:(rows,_,w)=>{reconstructed=rows;work=w;}});
  assert.equal(work.mode,"recipe-replay");assert.equal(work.schedules,3);
  assert.equal(result.codeHash,reference.codeHash);
  for(const a of reconstructed){
    assert.ok(full.some(b=>b.codeHash===a.codeHash));
    assert.ok(!prior.some(b=>b.codeHash===a.codeHash));
    assert.equal(verifyNativeMachine(next,"f",raw(a),{width:a.width,interpretation:a.interpretation}).status,"verified");
  }
  for(const mutate of [
    rows=>{rows[1].shape=hashObject("changed footprint");},
    rows=>{rows[1].recipe.kernel[0]=31;},
    rows=>{rows[1].recipe.kernel[4]="invalid scheduler";},
    rows=>{rows[1].recipe.kernel[1]="changed-root";},
    rows=>{rows[1]=structuredClone(rows[0]);}
  ]){
    const changed=structuredClone(recipes);mutate(changed);
    let alternatives,construction;
    const a=compileNativeMachine(next,"f",{replayRecipes:{recipes:changed,guidance},
      collectCandidates:(rows,_,w)=>{alternatives=rows;construction=w;}});
    assert.equal(construction.mode,"search");assert.equal(a.codeHash,reference.codeHash);
    assert.equal(alternatives.length,full.length);
  }
  let explicit;
  const baseline=compileNativeMachine(next,"f",{optimize:false,replayRecipes:{recipes,guidance},
    collectCandidates:(rows,_,w)=>{explicit=w;}});
  assert.equal(explicit.mode,"search");assert.equal(baseline.codeHash,compileNativeMachine(next,"f",{optimize:false}).codeHash);
});

test("replayed construction observations do not self-amplify and conflicting incumbents invalidate transfer",()=>{
  const key=x=>hashObject(["recipe-support-test",x]),index=createMachineEconomyIndex(),
    context={environment:key("env"),family:key("family"),computation:key("unseen")},
    kernel=method=>({width:64,interpretation:"signed",stack:false,kernel:[0,method,true,false,"source"]});
  function receipt(name,snapshot,mode,base="canonical"){
    const id=key([name,snapshot]),incumbent=key([name,"base"]),
      row=(shape,recipe,ratio)=>({plan:key([name,shape]),shape:key(shape),recipe,
        lowerPs:100,upperRatioBps:ratio,confirmationUpperRatioBps:ratio});
    return {id,body:{...context,key:id,computation:key(name),incumbent,
      construction:{mode,schedules:24,layouts:0},measurements:[
        {...row(base,kernel(base),10000),plan:incumbent},row("lead",kernel("lead"),9200),row("explore",kernel("explore"),10400),
        row("extra",kernel("extra"),11000)],elapsedMs:10,samples:512,repeats:9}};
  }
  index.add(receipt("one",1,"search"));index.add(receipt("one",2,"search"));
  index.add(receipt("two",1,"recipe-replay"));
  assert.equal(index.replay(context),undefined);
  index.add(receipt("three",1,"search"));
  const a=index.replay(context);assert.equal(a.guidance.relatedComputations,2);assert.equal(a.recipes.length,3);
  index.add(receipt("three",2,"search","other-base"));
  assert.equal(index.replay(context),undefined);
});

test("conditional scheduling families guide new guarded polynomials without changing the admitted guards",{skip:!supported,timeout:30000},t=>{
  const source=n=>compileNative(
    "fn f(x:int,y:int,m:int)->int requires x>=-100 && x<=100 && y>=-100 && y<=100 && m>=-10 && m<=10 = "+
    "m==0?0:m<1?(x+y)*(x+y)+"+n+":m<2?x*x+2*x*y+y*y+"+(n+2)+
    ":m<3?x*x+y*y+2*y*x-"+(n+6)+":(y+x)*(x+y)+"+(n+8)+";");
  const index=createMachineEconomyIndex(),ids=[];
  for(const n of [35,37]){
    const r=benchmarkMachine(source(n),"f");
    assert.equal(r.status,"measured",r.reason);assert.equal(r.body.measurements.length,6);
    ids.push(r.body.key);index.add({id:r.body.key,body:r.body});
  }
  const program=source(39),r=benchmarkMachine(program,"f",{machineEconomy:index.lookup,machineRecipes:index.replay});
  assert.equal(r.status,"measured",r.reason);
  assert.equal(r.body.guidance.mode,"recipe-replay");
  assert.equal(r.body.construction.mode,"recipe-replay");
  assert.equal(r.body.construction.layouts,3);
  assert.ok(r.body.construction.schedules<30);
  assert.equal(r.body.guidance.relatedComputations,2);
  assert.equal(r.body.guidance.measured,3);assert.deepEqual(r.body.guidance.receipts,ids.sort());
  const artifact=r.body.artifact;
  assert.equal(verifyNativeMachine(program,"f",raw(artifact),{width:artifact.width,interpretation:artifact.interpretation}).status,"verified");
  // A changed branch condition is a new cost family, even if its
  // arithmetic leaves retain precisely the same term footprint.
  const original="fn f(x:int,y:int,m:int)->int requires x>=-100 && x<=100 && y>=-100 && y<=100 && m>=-10 && m<=10 = m<1?x*x+y*y+39:x*x+y*y+41;",
    changed=compileNative(original.replace("m<1","m<2"));
  assert.notEqual(machineTimingContextFor(compileNative(original),"f").family,machineTimingContextFor(changed,"f").family);
  t.diagnostic(JSON.stringify({nominees:r.body.guidance.nominees,measured:r.body.guidance.measured,elapsedMs:r.body.elapsedMs}));
});


const fragmentProgram=(name,expression,renamed=false)=>compileNative(
  ("fn "+name+"(x:int,y:int,m:int)->int requires x>=-100 && x<=100 && y>=-100 && y<=100 && m>=-10 && m<=10 = "+expression+";")
    .replace(/\b(?:x|y|m)\b/g,n=>renamed?({x:"a",y:"b",m:"mode"})[n]:n));
const fragmentA="(x+y)*(x+y)+35",fragmentB="x*x-y",fragmentC="x*y-y*y+17",fragmentD="x*x+y*y+19";

test("new control families compose exact optimized arithmetic graphs from a reopened local journal",{skip:!supported,timeout:30000},async t=>{
  const root=dir(t),store=openEvolutionStore(root),
    sources=[["first","m<0?"+fragmentA+":"+fragmentB],
      ["second","m<2?"+fragmentC+":"+fragmentD],
      ["third","m==0?"+fragmentA+":m<1?"+fragmentC+":"+fragmentB]],records=[];
  let pinned;
  for(const [name,body] of sources){
    const p=fragmentProgram(name,body),r=await store.tuneMachine({program:p,functionName:name});
    assert.equal(r.status,"measured",r.reason);
    assert.ok(r.record.body.fragments?.length);
    assert.ok(r.record.body.fragmentGraph?.nodes.length);
    assert.ok(machineTimingBody.safeParse(r.record.body).success);
    records.push(r.record);
    if(name==="first")pinned=store.machineFeedback();
  }
  assert.ok(records[2].body.construction.fragmentRootHits>0);
  const env=records[0].body.environment,next=records[1].body.fragments.find(f=>!records[0].body.fragments.some(a=>a[0]===f[0]));
  assert.ok(next);
  assert.equal(pinned.fragments(env,next[0]),undefined);
  const reopened=openEvolutionStore(root),feedback=reopened.machineFeedback();
  assert.ok(feedback.fragments(env,next[0]));
  const p=fragmentProgram("heldout","m<-1?x*x+2*x*y+y*y+35:m<4?"+fragmentB+":m<8?"+fragmentC+":"+fragmentD),
    context=machineTimingContextFor(p,"heldout");
  assert.ok(records.every(r=>r.body.family!==context.family));
  const base=compileNativeMachine(p,"heldout",{collectCandidates:()=>{}}),
    learned=compileNativeMachine(p,"heldout",{machineFeedback:feedback}),work=learned.selection.construction;
  assert.equal(learned.codeHash,base.codeHash);
  assert.ok(work.fragmentHits>=20);assert.equal(work.fragmentRootHits,work.fragmentHits);
  assert.equal(work.fragmentRejected,0);assert.ok(work.schedules<base.selection.construction.schedules*.65);
  assert.equal(verifyNativeMachine(p,"heldout",raw(learned),{width:learned.evidence.width,interpretation:learned.evidence.interpretation}).status,"verified");
  const actual=await reopened.tuneMachine({program:p,functionName:"heldout"});
  assert.equal(actual.status,"measured",actual.reason);
  assert.equal(actual.record.body.incumbent,base.codeHash);
  assert.equal(actual.record.body.construction.fragmentRootHits,work.fragmentRootHits);
  assert.equal(actual.record.body.guidance,undefined);
  assert.ok(actual.record.body.fragments.length<work.fragmentMisses+1);
  const a=fragmentProgram("scalar","x*x+2*x*y+y*y+35",true),
    scalar=compileNativeMachine(a,"scalar",{machineFeedback:feedback});
  assert.equal(scalar.selection.construction.fragmentRootHits,2);
  assert.equal(scalar.selection.construction.schedules,2);
  assert.equal(verifyNativeMachine(a,"scalar",raw(scalar),{width:scalar.evidence.width,interpretation:scalar.evidence.interpretation}).status,"verified");
  t.diagnostic(JSON.stringify({trained:records.map(r=>({fragments:r.body.fragments.length,nodes:r.body.fragmentGraph.nodes.length})),
    full:base.selection.construction,composed:work,scalar:scalar.selection.construction,bytes:learned.evidence.bytes}));
});

test("fragment graph corruption and changed policies cannot substitute an unproved arithmetic result",{skip:!supported,timeout:30000},()=>{
  const p=fragmentProgram("first","m<0?"+fragmentA+":"+fragmentB),r=benchmarkMachine(p,"first");
  assert.equal(r.status,"measured",r.reason);
  const original=r.body,bad=structuredClone(original);
  assert.ok(bad.fragmentGraph.nodes.some(n=>n.op==="literal"&&n.value==="35"));
  for(const n of bad.fragmentGraph.nodes)if(n.op==="literal"&&n.value==="35")n.value="37";
  assert.ok(machineTimingBody.safeParse(bad).success);
  const goodIndex=createMachineEconomyIndex(),badIndex=createMachineEconomyIndex(),
    record={id:original.key,body:original};
  goodIndex.add(record);badIndex.add({id:original.key,body:bad});
  const target=fragmentProgram("newfn","x*x+2*x*y+y*y+35"),lookup=index=>key=>index.fragment(original.environment,key),
    valid=compileNativeMachine(target,"newfn",{kernelFeedback:lookup(goodIndex)}),
    fallback=compileNativeMachine(target,"newfn",{kernelFeedback:lookup(badIndex)}),
    baseline=compileNativeMachine(target,"newfn");
  assert.equal(valid.selection.construction.fragmentRootHits,2);
  assert.equal(fallback.selection.construction.fragmentRejected,2);
  assert.equal(fallback.selection.construction.fragmentHits,0);
  assert.equal(fallback.codeHash,baseline.codeHash);
  const malformed=structuredClone(original);malformed.fragments[0][4]=malformed.fragmentGraph.roots.length;
  assert.equal(machineTimingBody.safeParse(malformed).success,false);
  const incompatible=compileNativeMachine(target,"newfn",{kernelFeedback:lookup(goodIndex),objective:"size"});
  assert.equal(incompatible.selection.construction.fragmentHits,0);
  const key=original.fragments[0][0],pinned=goodIndex.fragmentSnapshot(),
    conflict=structuredClone(original);
  conflict.key=hashObject(["conflicting local fragment",original.key]);conflict.computation=hashObject(["new computation",original.computation]);
  conflict.fragments[0][1]=hashObject("different footprint");
  goodIndex.add({id:conflict.key,body:conflict});
  assert.equal(goodIndex.fragment(original.environment,key),undefined);
  assert.ok(pinned(original.environment,key));
  goodIndex.add({id:conflict.key,body:{...conflict,fragments:undefined,fragmentGraph:undefined}});
  assert.ok(goodIndex.fragment(original.environment,key));
  assert.equal(goodIndex.fragment(hashObject("different environment"),key),undefined);
});

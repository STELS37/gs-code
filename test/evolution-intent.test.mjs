import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {openEvolutionStore,writeEvolutionCatalog,readEvolutionCatalog} from "../src/evolution.mjs";
import {compileNative} from "../src/native-language.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {describeSelfhost,selfhostComponent} from "../src/selfhost/describe.mjs";

const before="fn f(x:int)->int=x*x+2*x+1; fn g(x:int)->int=x;";
const equivalent="fn f(x:int)->int=(x+1)*(x+1); fn g(x:int)->int=x;";
const next="fn f(x:int)->int=(x+1)*(x+1); fn g(x:int)->int=x+1;";
const component="test/math";
const decision={component,functionName:"f",category:"decision",objective:"Use exact integer arithmetic",
  rationale:"Preserve the declared mathematics without rounding",provenance:"test scenario"};
function workspace(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-intent-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
const identity=source=>compileNative(source).semanticHash;
const rehash=record=>{const {id,...body}=record;return {...body,id:hashObject(body)};};

test("intent has a canonical subject, distinct evidence classes and explicit revision history",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const p=store.propose({area:"compiler",problem:"Repeated arithmetic",hypothesis:"Factor exact expressions"}).record;
  const experiment=store.experiment({proposal:p.id,baseline:before,candidate:equivalent}).record;
  const evidence=(await store.verify(experiment.id)).record;
  assert.equal(evidence.body.report.verdict,"positive");
  const observation=store.observe({proposal:p.id,experiment:experiment.id,contributor:"test-agent",outcome:"negative",
    context:"synthetic measurement for testing evidence classification",metrics:[{name:"elapsed",unit:"ms",baseline:1,candidate:2}]}).record;
  const refs=[{kind:"proposal",id:p.id},{kind:"evidence",id:evidence.id},{kind:"observation",id:observation.id}];
  const request={...decision,program:before,alternatives:["B","A","B"],evidence:[...refs,refs[0]]};
  const first=store.recordIntent(request);
  assert.equal(first.inserted,1,"the program was already retained by its experiment");
  const same=peer.recordIntent({...request,program:"// comment\n"+before,alternatives:["A","B"],evidence:refs.reverse()});
  assert.equal(same.record.id,first.record.id);
  assert.equal(same.inserted,0);
  const context=store.intentContext({component,semanticHash:identity(before),functionName:"f"});
  assert.equal(context.total,1);
  const selected=context.items[0];
  assert.equal(selected.applicability,"exact");
  assert.equal(selected.history,"head");
  assert.deepEqual(selected.alternatives,["A","B"]);
  assert.equal(selected.evidence.find(r=>r.kind==="proposal").verification,"hypothesis");
  assert.equal(selected.evidence.find(r=>r.kind==="observation").verification,"reported-measurement");
  assert.equal(selected.evidence.find(r=>r.kind==="observation").outcome,"negative");
  assert.equal(selected.evidence.find(r=>r.kind==="evidence").verification,"current-evaluator");
  assert.equal(selected.evidence.find(r=>r.kind==="evidence").verdict,"positive");
  assert.equal(store.intentContext({component}).items[0].applicability,"unresolved");
  assert.equal(store.intentContext({component,functionName:"g"}).total,0);
  const goal=peer.recordIntent({component,category:"goal",objective:"Reduce redundant arithmetic",rationale:"Cost matters independently of correctness",program:next}).record;
  const replacement=peer.recordIntent({...decision,program:next,rationale:"Retained after the new program was reviewed",
    supersedes:[first.record.id,first.record.id]}).record;
  const current=store.intentContext({component,semanticHash:identity(next),functionName:"f",includeHistory:true});
  assert.equal(current.total,3);
  assert.equal(current.items.at(-1).id,first.record.id);
  assert.equal(current.items.at(-1).applicability,"historical");
  assert.equal(current.items.at(-1).history,"superseded");
  assert.deepEqual(current.items.at(-1).successors,[replacement.id]);
  assert.deepEqual(new Set(store.intentContext({component,semanticHash:identity(next),includeHistory:false}).items.map(r=>r.id)),new Set([goal.id,replacement.id]));
  const count=store.find().total;
  assert.throws(()=>store.recordIntent({...decision,program:next,functionName:"missing"}),/function is absent/);
  assert.throws(()=>store.recordIntent({...decision,program:next,component:"unrelated",supersedes:[first.record.id]}),/different subject/);
  assert.throws(()=>store.recordIntent({...decision,program:next,evidence:[{kind:"proposal",id:observation.id}]}),/missing proposal/);
  assert.equal(store.find().total,count,"invalid semantic knowledge cannot partially append its program");
  assert.deepEqual(openEvolutionStore(dir).intentContext({component,semanticHash:identity(next)}),store.intentContext({component,semanticHash:identity(next)}));
});

test("intent successors and their complete evidence graph survive unordered export, import and peer reconciliation",async t=>{
  const dir=workspace(t),store=openEvolutionStore(join(dir,"source")),peer=openEvolutionStore(join(dir,"peer"));
  const p=store.propose({area:"compiler",problem:"Arithmetic cost",hypothesis:"Factor exact expressions"}).record;
  const ex=store.experiment({proposal:p.id,baseline:before,candidate:equivalent}).record;
  const evidence=(await store.verify(ex.id)).record;
  const a=store.recordIntent({...decision,program:before,evidence:[{kind:"evidence",id:evidence.id},{kind:"proposal",id:p.id}]}).record;
  const b=store.recordIntent({...decision,program:equivalent,supersedes:[a.id]}).record;
  const c=store.recordIntent({...decision,program:next,supersedes:[b.id,a.id]}).record;
  const bundle=store.exportBundle(c.id);
  const intents=bundle.records.filter(r=>r.kind==="intent");
  assert.deepEqual(intents.map(r=>r.id),[a.id,b.id,c.id]);
  assert.ok(bundle.records.some(r=>r.id===evidence.id));
  const imported=await peer.importBundle({...bundle,records:[...bundle.records].reverse()});
  assert.equal(imported.inserted,bundle.records.length);
  assert.equal(imported.reproductions.length,1);
  assert.equal(imported.reproductions[0].matched,true);
  assert.equal((await peer.importBundle(bundle)).inserted,0);
  const query={component,semanticHash:identity(next)};
  assert.deepEqual(peer.intentContext(query).items,store.intentContext(query).items);
  const catalog=join(dir,"catalog");
  assert.equal(writeEvolutionCatalog(catalog,bundle).inserted,bundle.records.length);
  assert.deepEqual(readEvolutionCatalog(catalog),bundle);
  const remote=openEvolutionStore(join(dir,"remote"));
  await remote.sync({peer:catalog});
  assert.deepEqual(remote.intentContext(query).items,store.intentContext(query).items);
  const forged=rehash({...c,body:{...c.body,functionName:"missing",supersedes:[]}});
  const rejected=openEvolutionStore(join(dir,"rejected"));
  await assert.rejects(rejected.importBundle({...bundle,records:[...bundle.records.filter(r=>r.id!==c.id),forged]}),/function is absent/);
  assert.equal(rejected.find().total,0);
});

test("a real agent records intent and obtains current goals with compiled self-description, not Markdown",async t=>{
  const root=new URL("../",import.meta.url),dir=workspace(t);
  const source=readFileSync(new URL("src/selfhost/affine.gs",root),"utf8");
  const client=new Client({name:"gs-intent-integration",version:"1"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[fileURLToPath(new URL("src/mcp-stdio.mjs",root)),"--evolution-store",dir],
      env:{GS_CODE_EVOLUTION_STORE:dir}}));
    const call=async(name,args)=>{
      const result=await client.callTool({name,arguments:args});
      assert.notEqual(result.isError,true,JSON.stringify(result));
      return result.structuredContent;
    };
    const record=await call("gs_evolution_intent",{component:selfhostComponent("affine"),category:"goal",
      functionName:"circle_radius",program:source,objective:"Retain the integer circle identity",
      rationale:"The math kernel is shared by emitters"});
    const selected=await call("gs_code_guide",{topic:"selfhost",module:"affine",functionName:"circle_radius",includeIntent:true,verify:true});
    const module=selected.modules[0];
    assert.equal(module.intent.items[0].id,record.record.id);
    assert.equal(module.intent.items[0].applicability,"exact");
    assert.equal(module.functions[0].verification.status,"proven");
    const direct=await describeSelfhost({module:"affine",functionName:"circle_radius",includeIntent:true,verify:true},
      {intentContext:openEvolutionStore(dir).intentContext});
    assert.deepEqual(JSON.parse(JSON.stringify(direct)),selected);
    const cli=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL("src/cli.mjs",root)),
      "guide","selfhost",JSON.stringify({module:"affine",functionName:"circle_radius",includeIntent:true,verify:true})],
      {encoding:"utf8",env:{...process.env,GS_CODE_EVOLUTION_STORE:dir,GS_CODE_EVOLUTION_PEERS:"[]"}}));
    assert.ok(cli.modules[0].intent.items.some(r=>r.id===record.record.id&&r.applicability==="exact"));
    const noStore=await describeSelfhost({module:"affine",includeIntent:true});
    assert.equal(noStore.modules[0].intent.status,"unavailable");
    const review=await call("gs_evolution_review",{target:record.record.id,state:"discarded",reason:"The old direction is no longer applicable"});
    assert.equal(review.disposition,"discarded");
    const after=await call("gs_code_guide",{topic:"selfhost",module:"affine",functionName:"circle_radius",includeIntent:true});
    assert.equal(after.modules[0].intent.items.some(r=>r.id===record.record.id),false);
    assert.ok(after.modules[0].intent.total>0,"unrelated bundled knowledge must remain visible");
    const peer=new Client({name:"gs-review-peer-test",version:"1"});
    await peer.connect(new StdioClientTransport({command:process.execPath,
      args:[fileURLToPath(new URL("src/mcp-stdio.mjs",root)),"--evolution-store",dir],
      env:{GS_CODE_EVOLUTION_STORE:dir}}));
    try{
      const read=await peer.callTool({name:"gs_evolution_context",arguments:{component:record.record.body.component,includeHistory:true,includeInactive:true}});
      assert.notEqual(read.isError,true,JSON.stringify(read));
      assert.equal(read.structuredContent.items.find(r=>r.id===record.record.id).disposition,"discarded");
      const restore=await peer.callTool({name:"gs_evolution_review",arguments:{target:record.record.id,state:"active",reason:"Reconsidered the objective"}});
      assert.notEqual(restore.isError,true,JSON.stringify(restore));
      assert.equal(restore.structuredContent.disposition,"active");
      const again=await call("gs_code_guide",{topic:"selfhost",module:"affine",functionName:"circle_radius",includeIntent:true});
      assert.ok(again.modules[0].intent.items.some(r=>r.id===record.record.id));
    }finally{await peer.close();}

  }finally{await client.close();}
});


test("a typed intent directly drives the existing synthesis and independent evidence engine",async t=>{
  const store=openEvolutionStore(workspace(t)),source="fn f(x:int)->int=x;";
  const proposal=store.propose({area:"compiler",problem:"Increment the exact return value",hypothesis:"A literal edit meets the typed goal"}).record;
  const saved=store.recordIntent({component:"test/executable",category:"goal",functionName:"f",
    objective:"Increment the exact return value",rationale:"Preserve the admissible input domain",
    program:source,goals:["f = before.result + 1"],evidence:[{kind:"proposal",id:proposal.id}]}).record;
  assert.equal(saved.body.task.baseline,identity(source));
  assert.ok(saved.body.task.goalsHash);
  assert.equal(store.intentContext({component:"test/executable",semanticHash:identity(source)}).items[0].task.goalsHash,saved.body.task.goalsHash);
  const result=await store.trial({proposal:proposal.id,intent:saved.id,strategies:[{}]});
  assert.equal(result.intent,saved.id);
  assert.ok(result.runs.some(r=>r.solved===1&&r.semanticVerdict==="positive"));
  const solved=result.runs.find(r=>r.solved===1);
  assert.equal(store.get(solved.evidence).body.report.goals.status,"proven");
  const bad=rehash({...saved,body:{...saved.body,task:{...saved.body.task,goalsHash:"0".repeat(64)}}});
  const peer=openEvolutionStore(join(workspace(t),"peer"));
  const bundle=store.exportBundle(saved.id);
  await assert.rejects(peer.importBundle({...bundle,records:bundle.records.map(r=>r.id===saved.id?bad:r)}),/intent task does not match/);
  assert.equal(peer.find().total,0);
});

test("knowledge follows the complete declaration closure, not unrelated edits or a bare function hash",async t=>{
  const store=openEvolutionStore(workspace(t));
  const component="test/semantic-closure";
  const original="fn leaf(x:int)->int=x+1; fn mid(x:int)->int=leaf(x); fn f(x:int)->int=mid(x); fn other(x:int)->int=x;";
  const unrelated=original.replace("other(x:int)->int=x;","other(x:int)->int=x+7;");
  const dependency=unrelated.replace("leaf(x:int)->int=x+1;","leaf(x:int)->int=x+2;");
  const contract=unrelated.replace("leaf(x:int)->int=x+1;","leaf(x:int)->int requires x>=0=x+1;");
  const write=(details)=>store.recordIntent({component,program:original,category:"decision",
    objective:"Retain exact function semantics",rationale:"A local declaration-scoped design choice",...details}).record;
  const local=write({functionName:"f"});
  const whole=write({objective:"A whole-program architecture"});
  const task=write({category:"goal",functionName:"f",objective:"Change two outputs",goals:["f = before.result+1","other = before.result+1"]});
  const projected=store.intentContext({component,program:unrelated});
  assert.deepEqual(projected.items.map(r=>r.id),[local.id]);
  assert.equal(projected.items[0].applicability,"scope-preserved");
  assert.equal(projected.items[0].interpretation,"advisory");
  assert.deepEqual(projected.items[0].scope.changed,[]);
  const history=store.intentContext({component,program:unrelated,includeHistory:true});
  assert.equal(history.items.find(r=>r.id===whole.id).applicability,"historical");
  assert.equal(history.items.find(r=>r.id===task.id).applicability,"historical");
  assert.deepEqual(history.items.find(r=>r.id===task.id).scope.changed,["other"]);
  assert.equal(history.items.find(r=>r.id===task.id).task.baseline,identity(original));
  for(const program of [dependency,contract]){
    assert.equal(store.intentContext({component,program}).total,0);
    const previous=store.intentContext({component,program,includeHistory:true}).items.find(r=>r.id===local.id);
    assert.equal(previous.applicability,"historical");
    assert.deepEqual(previous.scope.changed,["f"]);
  }
  const removed=store.intentContext({component,program:"fn other(x:int)->int=x;",includeHistory:true}).items.find(r=>r.id===local.id);
  assert.deepEqual(removed.scope.changed,["f"]);
  assert.throws(()=>store.intentContext({component,program:unrelated,semanticHash:identity(original)}),/identity mismatch/);
});

test("goals can change across components; discarding a successor never implicitly resurrects an old goal",t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const program="fn f(x:int)->int=x;";
  const goal=(component,objective,supersedes=[])=>store.recordIntent({component,program,category:"goal",functionName:"f",
    objective,rationale:"A deliberate engineering direction",supersedes}).record;
  const a=goal("test/old-direction","Minimize computation");
  const b=goal("test/new-direction","Maximize accuracy even at higher cost",[a.id]);
  assert.equal(peer.intentContext({component:"test/old-direction",program}).total,0);
  assert.equal(peer.find({kind:"intent"}).total,1);
  const discarded=peer.reviewKnowledge({target:b.id,state:"discarded",reason:"Direction changed again"});
  assert.equal(discarded.disposition,"discarded");
  assert.equal(store.intentContext({component:"test/new-direction",program}).total,0);
  assert.equal(store.intentContext({component:"test/old-direction",program}).total,0);
  const restored=store.reviewKnowledge({target:a.id,state:"active",reason:"Explicitly select the earlier direction"});
  assert.equal(restored.disposition,"active");
  const selected=peer.intentContext({component:"test/old-direction",program}).items[0];
  assert.equal(selected.id,a.id);assert.equal(selected.history,"superseded");assert.equal(selected.selection,"selected");
  const c=goal("test/third-direction","Optimize cost and accuracy together",[a.id]);
  assert.equal(peer.intentContext({component:"test/old-direction",program}).total,0);
  assert.equal(peer.intentContext({component:"test/third-direction",program}).items[0].id,c.id);
  assert.equal(store.reviewKnowledge({target:a.id,state:"active",reason:"Explicitly select the earlier direction"}).inserted,1);
  assert.equal(peer.intentContext({component:"test/old-direction",program}).items[0].id,a.id);
});

test("an unverified blocker opinion is advisory, reversible and never revived by duplicate import",async t=>{
  const dir=workspace(t),store=openEvolutionStore(join(dir,"local")),second=openEvolutionStore(join(dir,"local"));
  const remote=openEvolutionStore(join(dir,"remote")),program="fn f(x:int)->int=x;";
  const details={component:"test/opinion",program,category:"decision",objective:"An agent conjectures that the adapter cannot run",
    rationale:"An unverified assertion, not a technical test or permission rule",contributor:"test-agent"};
  const record=store.recordIntent(details).record,bundle=store.exportBundle(record.id);
  assert.equal(store.intentContext({component:details.component,program}).items[0].interpretation,"advisory");
  const question=second.reviewKnowledge({target:record.id,state:"questioned",reason:"No reproducible evidence"});
  assert.equal(store.intentContext({component:details.component,program}).total,0);
  assert.equal(store.find({kind:"intent"}).total,0);
  const history=store.intentContext({component:details.component,program,includeInactive:true,includeHistory:true});
  assert.equal(history.items[0].disposition,"questioned");
  const discard=store.reviewKnowledge({target:record.id,state:"discarded",reason:"A successful test refuted the conjecture"});
  assert.equal(discard.record.body.previous,question.record.id);
  assert.equal(second.reviewKnowledge({target:record.id,state:"discarded",reason:"A successful test refuted the conjecture"}).inserted,0);
  assert.equal(store.recordIntent(details).disposition,"discarded");
  assert.equal((await store.importBundle(bundle)).inserted,0);
  assert.equal(second.intentContext({component:details.component,program}).total,0);
  await remote.importBundle(bundle);
  assert.equal(remote.intentContext({component:details.component,program}).total,1,"a local review is not a global peer command");
  await assert.rejects(remote.importBundle({...bundle,records:[...bundle.records,discard.record]}),/not portable/);
  assert.equal(store.get(record.id).id,record.id,"explicit historical retrieval remains possible");
  store.reviewKnowledge({target:record.id,state:"active",reason:"Reconsider based on a new hypothesis"});
  assert.equal(second.intentContext({component:details.component,program}).total,1);
});

test("review withdraws live evidence from search, agenda and already-warmed compiler optimization",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const baseline="fn f(x:int,y:int)->int=x*x-y*y;",candidate="fn f(x:int,y:int)->int=(x-y)*(x+y);";
  const saved=await store.contribute({proposal:{area:"compiler",problem:"Reviewable rewrite",hypothesis:"Factor the difference of squares"},baseline,candidate});
  assert.equal(saved.status,"positive");
  assert.equal(peer.optimizationRules().count,1);
  const observation=store.observe({proposal:saved.proposal,experiment:saved.experiment,contributor:"test-agent",
    outcome:"positive",context:"review test",reproduction:"run exact test",metrics:[{name:"elapsed",unit:"ms",baseline:2,candidate:1}]}).record;
  const intent=store.recordIntent({component:"test/review-evidence",program:baseline,category:"decision",functionName:"f",
    objective:"Consider this rewrite",rationale:"Evidence must remain independently reviewable",
    evidence:[{kind:"evidence",id:saved.evidence},{kind:"observation",id:observation.id}]}).record;
  store.reviewKnowledge({target:saved.evidence,state:"discarded",reason:"Reassess the proof engine"});
  assert.equal(peer.optimizationRules(),undefined);
  assert.equal(peer.find({kind:"evidence"}).total,0);
  assert.equal(peer.agenda({limit:32}).items.find(r=>r.experiment===saved.experiment).action,"reassess-evidence");
  assert.equal(peer.agenda({limit:32}).items.find(r=>r.experiment===saved.experiment).automatic,false);
  const explicit=await peer.verify(saved.experiment,{fresh:true});
  assert.equal(explicit.record.id,saved.evidence);assert.equal(explicit.disposition,"discarded");
  assert.equal(peer.optimizationRules(),undefined);
  store.reviewKnowledge({target:observation.id,state:"discarded",reason:"Measurement setup was wrong"});
  const context=peer.intentContext({component:"test/review-evidence",program:baseline}).items[0];
  assert.equal(context.id,intent.id);assert.equal(context.support,"review-needed");
  assert.equal(context.inactiveEvidence,2);assert.deepEqual(context.evidence,[]);
  assert.equal(peer.find({kind:"observation"}).total,0);
  store.reviewKnowledge({target:saved.evidence,state:"active",reason:"Independent review restored the proof"});
  assert.equal(peer.optimizationRules().count,1);
  store.reviewKnowledge({target:saved.experiment,state:"discarded",reason:"The experiment no longer addresses the task"});
  assert.equal(peer.optimizationRules(),undefined);
  assert.equal(peer.related({baseline,limit:32}).items.some(x=>x.experiment===saved.experiment),false);
  assert.equal(peer.find({kind:"experiment"}).total,0);
  assert.equal(peer.find({kind:"evidence"}).total,0);
  store.reviewKnowledge({target:saved.experiment,state:"active",reason:"Reconsider the experiment"});
  assert.equal(peer.optimizationRules().count,1);
  store.reviewKnowledge({target:saved.proposal,state:"discarded",reason:"The research question is obsolete"});
  assert.equal(peer.agenda({limit:32}).items.some(r=>r.proposal===saved.proposal),false);
  assert.equal(peer.optimizationRules().count,1,"a discarded hypothesis does not invalidate independent mathematical evidence");
});

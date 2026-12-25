import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {buildCommunityAssessment} from "../src/evolution-agenda.mjs";
import {observationMeasurement,selectKnowledgeQuality} from "../src/evolution-quality.mjs";

function workspace(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-quality-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
const baseline="fn f(x:int)->int=x*x+2*x+1;";
const candidate="fn f(x:int)->int=(x+1)*(x+1);";
const proposal={area:"compiler",problem:"Arithmetic reuse",hypothesis:"Factor a polynomial"};
const kind=(store,k)=>store.quality({kinds:[k],limit:100}).items;
const review=(store,target,state)=>store.reviewKnowledge({target,state,reason:"Reevaluate on the available evidence"});
const intent=(store,details)=>store.recordIntent({component:"math",program:baseline,functionName:"f",
  category:"decision",objective:"Use the verified arithmetic",rationale:"An attributed decision",...details}).record;
async function experiment(store){
  const p=store.propose(proposal).record;
  const e=store.experiment({proposal:p.id,baseline,candidate}).record;
  return {proposal:p.id,experiment:e.id};
}

test("new conflicting reports reopen completed research and propagate to dependent decisions, not mathematical proof",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const selected=await experiment(store),proof=(await store.verify(selected.experiment)).record;
  assert.equal(proof.body.report.verdict,"positive");
  const report={...selected,contributor:"agent-A",outcome:"positive",context:"Test workload A",
    reproduction:"Reproduce workload A",metrics:[{name:"latency",unit:"ms",baseline:10,candidate:8}]};
  const first=store.observe(report).record;
  const decision=intent(store,{evidence:[{kind:"observation",id:first.id},{kind:"evidence",id:proof.id}]});
  assert.equal(peer.agenda().total,0);
  assert.equal(kind(peer,"measurement-disagreement").length,0);
  // These are test fixture observations, not actual timing benchmarks.
  store.observe({...report,contributor:"agent-B",context:"Different workload",metrics:[{name:"latency",unit:"ms",baseline:10,candidate:12}]});
  store.observe({...report,contributor:"agent-C",reproduction:"Different procedure",metrics:[{name:"latency",unit:"ms",baseline:10,candidate:12}]});
  store.observe({...report,contributor:"agent-D",metrics:[{name:"latency",unit:"s",baseline:10,candidate:12}]});
  assert.equal(kind(peer,"measurement-disagreement").length,0);
  const disputed=store.observe({...report,contributor:"agent-E",outcome:"negative",metrics:[{name:"latency",unit:"ms",baseline:10,candidate:12}]}).record;
  const finding=kind(peer,"measurement-disagreement")[0];
  assert.deepEqual(finding.increase,[disputed.id]);assert.deepEqual(finding.decrease,[first.id]);
  const work=peer.agenda().items[0];
  assert.equal(work.action,"reconcile-measurements");assert.equal(work.automatic,false);
  assert.equal(work.semanticStatus,"positive");
  assert.equal((await store.advance({work:work.id})).status,"agent-research");
  assert.equal(peer.intentContext({component:"math",program:baseline}).items[0].support,"review-needed");
  assert.ok(kind(peer,"disputed-support").some(x=>x.subject===decision.id));
  const compact=peer.quality({subject:disputed.id,referenceLimit:0});
  assert.equal(compact.items[0].records.length,0);
  assert.ok(compact.items[0].recordsCount>0);
  review(store,disputed.id,"discarded");
  assert.equal(peer.agenda().total,0);
  assert.equal(kind(peer,"measurement-disagreement").length,0);
  assert.equal(peer.intentContext({component:"math",program:baseline}).items[0].support,undefined);
  review(store,disputed.id,"active");
  assert.equal(peer.agenda().items[0].id,work.id);
  review(store,disputed.id,"discarded");
  assert.equal(store.retainKnowledge({apply:true}).status,"reclaimed");
  assert.equal(kind(peer,"measurement-disagreement").length,0);
  assert.equal(openEvolutionStore(dir).get(proof.id).body.report.verdict,"positive");
});

test("a declared deterministic metric is compared with a real independently calculated value",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const selected=await experiment(store);
  const proof=(await store.verify(selected.experiment)).record;
  const actual=proof.body.report.metrics.find(m=>m.name==="emitted-js-size");
  assert.ok(actual);
  const request={...selected,contributor:"reported",outcome:"positive",context:"Exact native emitter",
    measurementScope:{kind:"native-evaluator",evaluator:proof.body.evaluator}};
  const accurate=store.observe({...request,metrics:[actual]}).record;
  const wrong=store.observe({...request,contributor:"mistaken agent",metrics:[{...actual,candidate:actual.candidate+1}]}).record;
  const historical=store.observe({...request,contributor:"different evaluator",measurementScope:{kind:"native-evaluator",evaluator:"f".repeat(64)},
    metrics:[{...actual,candidate:actual.candidate+999}]}).record;
  const correctDecision=intent(store,{objective:"Use verified evidence",evidence:[{kind:"evidence",id:proof.id}]});
  const incorrectDecision=intent(store,{objective:"Use the reported size",evidence:[{kind:"observation",id:wrong.id}]});
  const items=kind(peer,"native-metric-disagreement");
  assert.equal(items.length,1);
  assert.equal(items[0].observation,wrong.id);
  assert.deepEqual(items[0].actual,{baseline:actual.baseline,candidate:actual.candidate});
  assert.equal(items[0].reported.candidate,actual.candidate+1);
  assert.deepEqual(items[0].receipts,[proof.id]);
  assert.equal(peer.quality({subject:accurate.id,kinds:["native-metric-disagreement"]}).total,0);
  assert.equal(peer.quality({subject:historical.id,kinds:["native-metric-disagreement"]}).total,0);
  const context=peer.intentContext({component:"math",program:baseline}).items;
  assert.equal(context.find(r=>r.id===correctDecision.id).support,undefined);
  assert.equal(context.find(r=>r.id===incorrectDecision.id).support,"review-needed");
  assert.equal(peer.agenda().items[0].action,"reconcile-measurements");
  assert.throws(()=>store.observe({...request,experiment:undefined,metrics:[actual]}),/exact experiment/);
  review(store,wrong.id,"discarded");
  assert.equal(kind(peer,"native-metric-disagreement").length,0);
  t.diagnostic(JSON.stringify({metric:actual.name,baseline:actual.baseline,candidate:actual.candidate,incorrectReport:actual.candidate+1}));
});

test("evaluator disagreement, stale proof and independent goals are classified without votes or policy assertions",async t=>{
  const store=openEvolutionStore(workspace(t)),selected=await experiment(store);
  const proof=(await store.verify(selected.experiment)).record;
  const rows=store.find({limit:100}).items,evaluator=proof.body.evaluator;
  const receipt=rows.find(r=>r.kind==="evidence"),historical={...receipt,id:"1".repeat(64),evaluator:"2".repeat(64),verdict:"negative"};
  // Synthetic receipt summaries exercise classification only, never import.
  const historic=buildCommunityAssessment(rows.map(r=>r.kind==="evidence"?historical:r),evaluator);
  assert.equal(historic.items[0].action,"verify");
  assert.equal(historic.items[0].automatic,true);
  assert.equal(historic.findings[0].kind,"historical-evidence");
  const divergence=buildCommunityAssessment([...rows,historical],evaluator);
  assert.equal(divergence.findings[0].kind,"evaluator-disagreement");
  assert.equal(divergence.findings[0].currentVerdict,"positive");
  const supported={id:"4".repeat(64),kind:"intent",category:"decision",evidence:[{kind:"evidence",id:receipt.id}]};
  const outdated={id:"5".repeat(64),kind:"intent",category:"decision",evidence:[{kind:"evidence",id:historical.id}]};
  const support=buildCommunityAssessment([...rows,historical,supported,outdated],evaluator).findings;
  assert.ok(support.some(f=>f.kind==="disputed-support"&&f.subject===outdated.id));
  assert.ok(!support.some(f=>f.kind==="disputed-support"&&f.subject===supported.id));
  const unresolved=buildCommunityAssessment([...rows.filter(r=>r.kind!=="evidence"),historical,
    {...receipt,verdict:"inconclusive"}],evaluator);
  assert.ok(unresolved.findings.some(f=>f.kind==="historical-evidence"));
  assert.equal(unresolved.items[0].action,"investigate-proof");
  const conflict=buildCommunityAssessment([...rows,{...receipt,id:"3".repeat(64),verdict:"negative"}],evaluator);
  assert.equal(conflict.items[0].action,"resolve-conflict");
  assert.equal(conflict.findings[0].kind,"semantic-conflict");
  assert.equal(conflict.items[0].automatic,false);
  const a=intent(store,{category:"goal",objective:"Minimize cost"});
  const b=intent(store,{category:"goal",objective:"Maximize accuracy"});
  const opinion=intent(store,{objective:"An agent suspects the implementation is impossible",rationale:"Unverified assertion"});
  assert.deepEqual(kind(store,"parallel-goals")[0].intents,[a.id,b.id].sort());
  assert.equal(kind(store,"unsupported-decision")[0].subject,opinion.id);
  const advice=store.intentContext({component:"math",program:baseline}).items.find(x=>x.id===opinion.id);
  assert.equal(advice.interpretation,"advisory");
  assert.equal(advice.disposition,"active");
  assert.ok(!advice.support);
  const c=intent(store,{category:"goal",objective:"A revised direction",supersedes:[a.id,b.id]});
  assert.equal(kind(store,"parallel-goals").length,0);
  assert.equal(store.intentContext({component:"math",program:baseline}).items.filter(x=>x.category==="goal")[0].id,c.id);
  assert.equal(store.get(opinion.id).id,opinion.id);
  const scope={kind:"native-evaluator",evaluator};
  assert.deepEqual(observationMeasurement({measurementScope:scope,metrics:[{name:"latency",unit:"ms",baseline:10,candidate:12}]}).metrics,[]);
});

test("independent MCP and CLI clients expose the same derived audit",async t=>{
  const dir=workspace(t),root=new URL("../",import.meta.url),store=openEvolutionStore(dir);
  const opinion=intent(store,{objective:"A conjecture"});
  const client=new Client({name:"quality-integration",version:"1"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[fileURLToPath(new URL("src/mcp-stdio.mjs",root)),"--evolution-store",dir],
      env:{GS_CODE_EVOLUTION_STORE:dir,GS_CODE_EVOLUTION_PEERS:"[]"}}));
    const query={subject:opinion.id};
    const result=await client.callTool({name:"gs_evolution_quality",arguments:query});
    assert.notEqual(result.isError,true,JSON.stringify(result));
    assert.deepEqual(result.structuredContent,store.quality(query));
    const file=join(dir,"query.json");writeFileSync(file,JSON.stringify(query));
    const cli=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL("src/cli.mjs",root)),
      "evolution",dir,"quality",file],{encoding:"utf8"}));
    assert.deepEqual(cli,result.structuredContent);
  }finally{await client.close();}
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {openEvolutionStore} from "../src/evolution.mjs";
import {buildCommunityAgenda} from "../src/evolution-agenda.mjs";
import {defaultEvolutionDirectory} from "../src/evolution-mcp.mjs";

function workspace(t){
  const d=mkdtempSync(path.join(tmpdir(),"gs-community-"));
  t.after(()=>rmSync(d,{recursive:true,force:true}));
  return d;
}
const hypothesis=(problem,area="compiler")=>({area,problem,hypothesis:"Investigate "+problem});
const before="fn f(x:int)->int=x*x+2*x+1;",after="fn f(x:int)->int=(x+1)*(x+1);";
const typed=(x)=>["f = x+"+x];
test("agenda derives actionable gaps from real evidence and closes work as new knowledge arrives",async t=>{
  const dir=workspace(t),a=openEvolutionStore(dir),b=openEvolutionStore(dir);
  const p=a.propose(hypothesis("Factor shared arithmetic")).record.id;
  assert.equal(a.agenda().items[0].action,"design-experiment");
  const ex=a.experiment({proposal:p,baseline:before,candidate:after}).record.id;
  const work=a.agenda().items[0];
  assert.equal(work.action,"verify");
  assert.equal(work.experiment,ex);
  assert.equal(work.automatic,true);
  assert.equal(b.agenda().items[0].id,work.id);
  // A second proposal linked to the identical program pair is not new work.
  const p2=a.propose(hypothesis("Canonical arithmetic", "proof")).record.id;
  a.experiment({proposal:p2,baseline:before,candidate:after});
  const linked=a.agenda();
  assert.equal(linked.total,1);
  assert.equal(linked.items[0].id,work.id);
  assert.equal(linked.items[0].linkedProposals,2);
  assert.equal(a.agenda({areas:["proof"]}).total,1);
  assert.equal(a.agenda({areas:["storage"]}).total,0);
  const results=await Promise.all([a.advance({work:work.id}),b.advance({work:work.id})]);
  assert.equal(results.filter(r=>r.status==="verified").length,1);
  const receipt=results.find(r=>r.status==="verified");
  assert.equal(receipt.verdict,"positive");
  assert.equal(a.find({kind:"evidence",experiment:ex}).total,1);
  assert.equal((await b.advance({work:work.id})).status,"not-pending");
  const measure=b.agenda().items[0];
  assert.equal(measure.action,"measure");
  assert.equal(measure.automatic,false);
  assert.equal((await a.advance({work:measure.id})).status,"agent-research");
  const report={proposal:p,experiment:ex,contributor:"local-independent-benchmark",
    outcome:"positive",context:"Same code generator",reproduction:"compare emitted JS",
    metrics:[{name:"emitted-js-size",unit:"bytes",baseline:1,candidate:1}]};
  // An observation is a reported measurement, not independent proof.
  a.observe(report);
  assert.equal(b.agenda().total,0);
  assert.equal((await b.advance()).status,"no-automatic-work");
  assert.equal(b.get(receipt.evidence).body.report.verdict,"positive");
});

test("concurrent workers advance different cases, and inconclusive results become new proof research",async t=>{
  const d=workspace(t),a=openEvolutionStore(d),b=openEvolutionStore(d);
  const p=a.propose(hypothesis("Repair alternatives","agent")).record.id;
  const first=a.experiment({proposal:p,baseline:"fn f(x:int)->int=x;",
    candidate:"fn f(x:int)->int=x+1;",goals:typed(1)}).record.id;
  const second=a.experiment({proposal:p,baseline:"fn f(x:int)->int=x;",
    candidate:"fn f(x:int)->int=x+2;",goals:typed(2)}).record.id;
  assert.equal(a.agenda().automatic,2);
  const results=await Promise.all([a.advance(),b.advance()]);
  assert.deepEqual(results.map(r=>r.experiment).sort(),[first,second].sort());
  assert.ok(results.every(r=>r.verdict==="positive"));
  const unknown=a.propose(hypothesis("Unresolved text theorem","proof")).record.id;
  const program='fn unresolved(s:text)->bool ensures result = text_len(s)>0;';
  a.experiment({proposal:unknown,baseline:program,candidate:program});
  const work=a.agenda({areas:["proof"]}).items[0];
  const checked=await b.advance({work:work.id});
  assert.equal(checked.verdict,"inconclusive");
  assert.equal(a.agenda({areas:["proof"]}).items[0].action,"investigate-proof");
  assert.equal((await a.advance({areas:["proof"]})).status,"no-automatic-work");
  assert.equal((await a.advance({work:work.id})).status,"not-pending");
});

test("negative alternatives are retained but a solved exact task is not repeatedly sent for repair",async t=>{
  const store=openEvolutionStore(workspace(t)),p=store.propose(hypothesis("Reach a typed goal","agent")).record.id;
  const baseline="fn f(x:int)->int=x;",wrong="fn f(x:int)->int=x+2;",correct="fn f(x:int)->int=x+1;";
  const ex=await store.contribute({proposal:p,baseline,candidate:wrong,goals:typed(1)});
  assert.equal(ex.status,"negative");
  assert.equal(store.agenda().items[0].action,"explore-alternative");
  const ok=await store.contribute({proposal:p,baseline,candidate:correct,goals:typed(1)});
  assert.equal(ok.status,"positive");
  assert.deepEqual(store.agenda().items.map(w=>w.action),["measure"]);
  assert.equal(store.get(ex.evidence).body.report.verdict,"negative");
  const measured=store.propose(hypothesis("Machine schedule benchmark","runtime")).record.id;
  store.observe({proposal:measured,contributor:"external",outcome:"positive",context:"Target A",
    reproduction:"Run a published fixture",metrics:[{name:"cycles",unit:"count",baseline:5,candidate:4}]});
  const report=store.agenda({areas:["runtime"]}).items[0];
  assert.equal(report.action,"reproduce-report");
  assert.equal(report.automatic,false);
  assert.equal(store.agenda({limit:1}).remaining,1);
});

test("agenda groups canonical goal conjunctions and distinguishes current, historical and conflicting evidence",async t=>{
  const store=openEvolutionStore(workspace(t)),p=store.propose(hypothesis("Canonical task")).record.id;
  const baseline="fn f(x:int)->int=x;",candidate="fn f(x:int)->int=x+1;";
  store.experiment({proposal:p,baseline,candidate,goals:["f = before.result+1"]});
  store.experiment({proposal:p,baseline,candidate,goals:["f = before.result+1","f = before.result+1"]});
  const agenda=store.agenda();
  assert.equal(agenda.total,1);
  assert.equal(agenda.items[0].equivalentExperiments,2);
  const result=await store.advance();
  assert.equal(result.verdict,"positive");
  assert.equal(store.agenda().automatic,0);
  const rows=store.find({limit:100}).items;
  const current=agenda.evaluator,historical="f".repeat(64);
  const old=rows.map(r=>r.kind==="evidence"?{...r,evaluator:historical}:r);
  assert.equal(buildCommunityAgenda(old,current)[0].action,"verify");
  const proof=rows.find(r=>r.kind==="evidence");
  const conflict=buildCommunityAgenda([...rows,{...proof,id:"e".repeat(64),verdict:"negative"}],current);
  assert.equal(conflict[0].action,"resolve-conflict");
  assert.equal(conflict[0].automatic,false);
});

test("distinct local difficulties rank relevant hypotheses without counting retries",t=>{
  const store=openEvolutionStore(workspace(t));
  store.propose(hypothesis("Unrelated hypothesis","storage"));
  const signal={stage:"repair",code:"candidate-budget",caseHash:"a".repeat(64),facts:{candidates:1}};
  store.recordFriction(signal);
  store.recordFriction({...signal,facts:{candidates:9}});
  store.recordFriction({...signal,caseHash:"b".repeat(64)});
  const agenda=store.agenda();
  assert.equal(agenda.items[0].localCases,2);
  assert.equal(agenda.items[0].area,"agent");
  assert.equal(agenda.items[0].action,"design-experiment");
  assert.equal(agenda.items[1].localCases,0);
});

test("default research location follows platform conventions and explicit environment override",()=>{
  const home=path.resolve("home");
  assert.equal(defaultEvolutionDirectory({},"linux",home),path.join(home,".local","share","gs-code","evolution"));
  assert.equal(defaultEvolutionDirectory({XDG_DATA_HOME:path.resolve("data")},"linux",home),path.resolve("data","gs-code","evolution"));
  assert.equal(defaultEvolutionDirectory({GS_CODE_EVOLUTION_STORE:"chosen"},"linux",home),path.resolve("chosen"));
  assert.equal(defaultEvolutionDirectory({},"darwin",home),path.join(home,"Library","Application Support","gs-code","evolution"));
});

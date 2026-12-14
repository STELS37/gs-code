import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync,appendFileSync,cpSync,symlinkSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {openEvolutionStore} from "../src/evolution.mjs";
import {nativeModuleClosure} from "../src/native-module-identity.mjs";
import {buildEvaluatorScope} from "../src/evolution-evaluator-identity.mjs";
import {verificationPortfolio,verificationEnvironment} from "../src/evolution-economy.mjs";

function workspace(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-economy-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
const baseline="fn f(x:int)->int=x*x+2*x+1;";
const candidate="fn f(x:int)->int=(x+1)*(x+1);";
const proposal={area:"compiler",problem:"Arithmetic reuse",hypothesis:"Factor a polynomial"};

test("the same locally evaluated proof has one cost observation and zero durable writes on reuse",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const p=store.propose(proposal).record.id;
  const experiment=store.experiment({proposal:p,baseline,candidate}).record.id;
  const measured=await store.verify(experiment);
  assert.equal(measured.inserted,1);
  assert.equal(measured.economics.mode,"evaluated");
  assert.ok(measured.economics.wallNs>0);
  assert.ok(measured.economics.evidenceBytes>0);
  const count=()=>peer.find({kind:"timing",timingType:"verification",experiment}).total;
  assert.equal(peer.find({timingType:"verification"}).items[0].timingType,"verification");
  assert.equal(count(),1);
  const reused=await peer.verify(experiment);
  assert.equal(reused.reused,true);
  assert.equal(reused.inserted,0);
  assert.equal(reused.record.id,measured.record.id);
  assert.equal(reused.economics.priorEvaluationNs,measured.economics.wallNs);
  assert.equal(reused.revision,measured.revision);
  assert.equal(count(),1);
  const fresh=await peer.verify(experiment,{fresh:true});
  assert.equal(fresh.economics.mode,"evaluated");
  assert.equal(fresh.economics.storedCostReceipts,0);
  assert.equal(count(),1);
  const bundle=store.exportBundle(p);
  assert.ok(bundle.records.every(r=>r.kind!=="timing"));
  const remote=openEvolutionStore(join(dir,"remote"));
  const imported=await remote.importBundle(bundle);
  assert.equal(imported.inserted,bundle.records.length);
  assert.equal(imported.localCostReceipts,1);
  assert.equal(remote.find({kind:"timing",experiment}).total,1);
  assert.equal((await remote.importBundle(bundle)).inserted,0);
  assert.equal(remote.find({kind:"timing",experiment}).total,1);
  t.diagnostic(JSON.stringify({evaluationNs:measured.economics.wallNs,reuseRequestNs:reused.economics.wallNs,
    evidenceBytes:measured.economics.evidenceBytes}));
});

test("incremental dependency graph follows real import edits and conservatively expands opaque imports",t=>{
  const root=workspace(t);
  writeFileSync(join(root,"main.mjs"),'import {f} from "./leaf.mjs"; export const x=f();');
  writeFileSync(join(root,"leaf.mjs"),"export const f=()=>1;");
  writeFileSync(join(root,"unrelated.mjs"),"export const unused=2;");
  const options={root,entries:["main.mjs"]};
  const full=nativeModuleClosure(options);
  assert.deepEqual(full.files,["leaf.mjs","main.mjs"]);
  const warm=nativeModuleClosure({...options,previous:full.index});
  assert.equal(warm.identity,full.identity);assert.equal(warm.parsed,0);assert.equal(warm.reused,2);
  appendFileSync(join(root,"unrelated.mjs"),"export const other=3;");
  assert.equal(nativeModuleClosure({...options,previous:full.index}).identity,full.identity);
  writeFileSync(join(root,"leaf.mjs"),'import {unused} from "./unrelated.mjs"; export const f=()=>unused;');
  const changed=nativeModuleClosure({...options,previous:full.index});
  assert.equal(changed.parsed,2);assert.equal(changed.reused,1);
  assert.notEqual(changed.identity,full.identity);
  assert.equal(changed.identity,nativeModuleClosure(options).identity);
  writeFileSync(join(root,"leaf.mjs"),"export const f=()=>import(globalThis.path);");
  const opaque=nativeModuleClosure({...options,previous:changed.index});
  assert.equal(opaque.mode,"conservative-tree");
  assert.ok(opaque.files.includes("unrelated.mjs"));
  appendFileSync(join(root,"unrelated.mjs"),"export const z=4;");
  assert.notEqual(nativeModuleClosure({...options,previous:opaque.index}).identity,opaque.identity);
});

test("economic portfolio uses measured exact-case costs and explicit caller value, not a truth score",()=>{
  const items=[{id:"expensive",experiment:"a",automatic:true,localCases:1},
    {id:"useful",experiment:"b",automatic:true,localCases:4},
    {id:"new",experiment:"c",automatic:true,localCases:1}];
  const env=verificationEnvironment(),data={a:[{environment:env,wallNs:9000000,evaluator:"old"}],
    b:[{environment:env,wallNs:3000000,evaluator:"old"}],
    c:[{environment:"different-host",wallNs:1,evaluator:"current"}]};
  const plan=verificationPortfolio(items,{budgetMs:5,valuePerCaseMs:2},key=>data[key],"current");
  assert.deepEqual(plan.selected,["useful"]);
  assert.deepEqual(plan.unmeasured,["new"]);
  assert.equal(plan.measuredCandidates.find(x=>x.work==="useful").basis,"historical-evaluator");
  assert.equal(plan.estimatedCostNs,"3000000");
  const explore=verificationPortfolio(items,{budgetMs:1,valuePerCaseMs:2},key=>data[key],"current");
  assert.equal(explore.exploration,"new");
  assert.equal(verificationPortfolio(items,{budgetMs:1,valuePerCaseMs:2,exploreUnmeasured:false},key=>data[key],"current").exploration,undefined);
});

test("unrelated runtime edits preserve persisted evidence across processes; proof dependency edits force replay",async t=>{
  const dir=workspace(t),root=fileURLToPath(new URL("../",import.meta.url)),copy=join(dir,"checkout"),storeDir=join(dir,"store");
  mkdirSync(copy);
  cpSync(join(root,"src"),join(copy,"src"),{recursive:true});
  cpSync(join(root,"package-lock.json"),join(copy,"package-lock.json"));
  cpSync(join(root,"package.json"),join(copy,"package.json"));
  symlinkSync(join(root,"node_modules"),join(copy,"node_modules"),"junction");
  // Measure incremental invalidation from the exact copied source
  // snapshot, independently of the age of the shipped acceleration index.
  writeFileSync(join(copy,"src/generated/evolution-evaluator-index.json"),JSON.stringify(buildEvaluatorScope().index)+"\n");
  const script="import {openEvolutionStore} from './src/evolution.mjs';"+
    "const store=openEvolutionStore(process.argv[1]);"+
    "const p=store.propose("+JSON.stringify(proposal)+").record.id;"+
    "const ex=store.experiment({proposal:p,baseline:"+JSON.stringify(baseline)+",candidate:"+JSON.stringify(candidate)+"}).record.id;"+
    "const plan=store.agenda({economics:{budgetMs:1000,valuePerCaseMs:1000}});"+
    "const scope=store.quality({limit:0,evaluatorScope:true}).evaluatorScope;"+
    "const v=await store.verify(ex); console.log(JSON.stringify({scope,plan:plan.economics,record:v.record.id,reused:v.reused,economics:v.economics}));";
  const run=()=>JSON.parse(execFileSync(process.execPath,["--input-type=module","-e",script,storeDir],{cwd:copy,encoding:"utf8"}));
  const first=run();
  assert.equal(first.reused,false);assert.equal(first.scope.mode,"module-closure");
  assert.ok(!first.scope.files.includes("evolution-agenda.mjs"));
  appendFileSync(join(copy,"src/evolution-agenda.mjs"),"\nexport const independentResearchFeature=1;\n");
  const unrelated=run();
  assert.equal(unrelated.scope.identity,first.scope.identity);
  assert.equal(unrelated.record,first.record);assert.equal(unrelated.reused,true);
  appendFileSync(join(copy,"src/native-proof.mjs"),"\n// Changed proof implementation dependency.\n");
  const changed=run();
  assert.notEqual(changed.scope.identity,first.scope.identity);
  assert.notEqual(changed.record,first.record);assert.equal(changed.reused,false);
  // Only the edited reachable dependency requires parsing.
  assert.equal(first.scope.parsed,0);
  assert.equal(unrelated.scope.parsed,0);
  assert.equal(changed.scope.parsed,1);
  assert.equal(changed.plan.measuredCandidates[0].basis,"historical-evaluator");
  assert.ok(changed.plan.selected.length);
  t.diagnostic(JSON.stringify({scopeFiles:first.scope.files.length,reparsedAfterProofChange:changed.scope.parsed,
    reuseNs:unrelated.economics.wallNs,evaluationNs:first.economics.wallNs}));
});

test("advance executes one economic exploration and records the real verification cost",async t=>{
  const store=openEvolutionStore(workspace(t));
  const p=store.propose(proposal).record.id;
  const experiment=store.experiment({proposal:p,baseline,candidate}).record.id;
  const work=store.agenda().items[0];
  const disabled=await store.advance({economics:{budgetMs:0,valuePerCaseMs:100}});
  assert.equal(disabled.status,"not-selected-by-economics");
  assert.equal(store.find({kind:"evidence",experiment}).total,0);
  const result=await store.advance({economics:{budgetMs:100,valuePerCaseMs:100}});
  assert.equal(result.status,"verified");
  assert.equal(result.plan.exploration,work.id);
  assert.equal(result.economics.mode,"evaluated");
  assert.equal(result.verdict,"positive");
  assert.equal(store.find({kind:"timing",experiment}).total,1);
});

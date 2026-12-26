// Learn a novel agent-authored relation, reopen the journal, and transfer
// it to an independently authored application. Compare real render work.
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync} from "node:fs";
import {rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {hashObject} from "../../src/snapshot.mjs";
import {describeNativeVisualRevision} from "../../src/native-visual-revision.mjs";
import {openNativeVisualKnowledge} from "../../src/native-visual-knowledge.mjs";
const runNativeVisualRevision = () => { throw new Error("RETIRED: legacy-archive/revise-native-visual.mjs removed; use selfhost-pure-gs/cores-bundle-28/bin/gs_visual_knowledge_core.elf"); };
const source=readFileSync(new URL("../../examples/native-visual-repair.gs",import.meta.url),"utf8");
const donor=describeNativeVisualRevision(source,"lab"),prior=donor.arrangements[0].preferences[0];
const v=name=>({op:"var",type:"int",name}),n=value=>({op:"literal",type:"int",value:String(value)});
const binary=(op,a,b,type="int")=>({op,type,args:[a,b]}),eq=(a,b)=>binary("eq",a,b,"bool");
const creative={schema:"gs-code/native-visual-proposal-v1",compositionId:"lab",
  baseSourceHash:donor.sourceHash,basePresentationHash:donor.presentationHash,
  edits:[{minWidth:0,id:prior.id,expectedHash:prior.hash,replacement:{...prior.bundle,relations:[
    ...prior.bundle.relations,eq(v("first.left"),n(0)),eq(v("second.right"),v("frame.width")),
    eq(v("second.left"),binary("add",v("first.right"),n(12))),
    eq(binary("mul",n(3),v("first.width")),binary("mul",n(2),v("second.width")))
  ]}}]};
const target=[
  "state stock:int;",
  "invariant before.stock >= 0;",
  "op receive(qty:int) requires arg.qty >= 0 set stock = before.stock + arg.qty;",
  "op dispatch(qty:int) requires arg.qty >= 0 && arg.qty <= before.stock set stock = before.stock - arg.qty;",
  'screen "Warehouse";',
  'compose workspace "Stock operations" gap 12;',
  '  action zeta "Receive stock" receive;',
  '  action alpha "Dispatch stock" dispatch layer 1;',
  '  value quantity "Inventory" state.stock;',
  "  arrange 0;",
  "    quantity.left == 0;",
  "    prefer aligned 35;",
  "      alpha.top == zeta.top;", // opposite operand order, opposite identifier sort order
  "      zeta.width >= 400;",
  "      alpha.width >= 400;",
  "      quantity.width >= 100;", // target-only relation must survive
  "    end;",
  "  end;",
  "end;",
  "end;"
].join("\n");
const targetContext=describeNativeVisualRevision(target,"workspace");
assert.notEqual(targetContext.modelHash,donor.modelHash);
const cases=[
  {id:"wide",width:1280,height:900,state:{stock:"800"}},
  {id:"narrow",width:390,height:850,theme:"dark",state:{stock:"9".repeat(48)}}
];
const dir=mkdtempSync(path.join(tmpdir(),"gs-visual-knowledge-"));
try{
  let knowledge=openNativeVisualKnowledge(dir);
  const trained=await runNativeVisualRevision({model:source,compositionId:"lab",
    cases:[{id:"donor_wide",width:1280,height:900,state:{count:"5"}},
      {id:"donor_narrow",width:390,height:850,state:{count:"0"}}],
    proposals:[creative],budget:0,knowledge});
  assert.equal(trained.recommendation,hashObject(creative));
  assert.equal(trained.knowledge.recorded.length,1);
  assert.equal(trained.knowledge.recorded[0].status,"stored");
  assert.equal(knowledge.describe().recipes,1);
  knowledge=openNativeVisualKnowledge(dir);
  const measured=async options=>{
    const start=performance.now(),report=await runNativeVisualRevision({model:target,compositionId:"workspace",cases,...options});
    return {report,wallMs:performance.now()-start};
  };
  const cold=await measured({}),warm=await measured({knowledge});
  assert.equal(cold.report.search.generated,4);
  assert.equal(cold.report.trials.length,4);
  assert.equal(warm.report.search.generated,0);
  assert.equal(warm.report.knowledge.completedByReuse,true);
  assert.equal(warm.report.knowledge.guidedTrials,1);
  assert.equal(warm.report.trials.length,1);
  const coldWinner=cold.report.trials.find(t=>t.id===cold.report.recommendation);
  const warmWinner=warm.report.trials.find(t=>t.id===warm.report.recommendation);
  for(const winner of [coldWinner,warmWinner]){
    assert.ok(winner);
    assert.equal(winner.comparison.status,"observed-improvement");
    assert.equal(winner.comparison.cleanCases,2);
    assert.equal(winner.comparison.newFindings,0);
  }
  assert.equal(warmWinner.kind,"learned-recipe");
  assert.equal(warmWinner.knowledge.support,1);
  assert.equal(warmWinner.revision.changes[0].retained,4);
  assert.equal(warmWinner.revision.changes[0].removed,0);
  const learned=describeNativeVisualRevision(warm.report.recommendedModel,"workspace");
  assert.equal(learned.modelHash,targetContext.modelHash);
  assert.deepEqual(learned.arrangements[0].required,targetContext.arrangements[0].required);
  const wide=warmWinner.review.cases[0].trials[0].observation.nodes;
  const zeta=wide.find(n=>n.id==="zeta").slot,alpha=wide.find(n=>n.id==="alpha").slot;
  assert.ok(Math.abs(zeta.width*3-alpha.width*2)<=3);
  assert.equal(knowledge.describe().recipes,1);
  assert.equal(knowledge.describe().receipts,2);
  // At 900 pixels the learned 2:3 composition cannot meet the first
  // form's original minimum width. A clean fallback is not active
  // reuse of the artistic relation; generic search must still run.
  const middle=await runNativeVisualRevision({model:target,compositionId:"workspace",knowledge,
    cases:[{id:"middle",width:900,height:850,state:{stock:"800"}}]});
  assert.equal(middle.knowledge.completedByReuse,false);
  assert.equal(middle.search.generated,4);
  assert.equal(middle.trials[0].kind,"learned-recipe");
  assert.equal(middle.trials[0].comparison.cases[0].activeEdits.length,0);
  assert.ok(middle.recommendation);
  const stats=knowledge.describe();
  console.log(JSON.stringify({status:"passed",donorModel:donor.modelHash,targetModel:targetContext.modelHash,
    cold:{generated:cold.report.search.generated,candidateTrials:cold.report.trials.length,
      renderedTrials:cases.length*(cold.report.trials.length+1),wallMs:cold.wallMs},
    warm:{generated:warm.report.search.generated,candidateTrials:warm.report.trials.length,
      renderedTrials:cases.length*(warm.report.trials.length+1),wallMs:warm.wallMs,
      retained:warmWinner.revision.changes[0].retained,removed:warmWinner.comparison.removedFindings,
      newFindings:warmWinner.comparison.newFindings,ratio:[zeta.width,alpha.width]},
    middle:{reuseCompleted:middle.knowledge.completedByReuse,generated:middle.search.generated,
      recommendation:middle.trials.find(t=>t.id===middle.recommendation)?.kind},
    storage:stats},null,2));
}finally{await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}

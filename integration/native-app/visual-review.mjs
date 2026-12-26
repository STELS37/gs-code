// Real-rendered independent witnesses, not a restatement of the solver.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const runNativeVisualReview = () => { throw new Error("RETIRED: legacy-archive/review-native-visual.mjs removed; use integration/native-app/zero-libc/native_app_visual_assess.elf"); };
import {hashObject} from "../../src/snapshot.mjs";
const source=readFileSync(new URL("../../examples/native-ledger-synthesis.gs",import.meta.url),"utf8");
const initial={balance:"120000",savings:"80000",frozen:false};
const captures=new Map();
const cases=[
  {id:"wide",width:1280,height:900,state:initial},
  {id:"medium",width:550,height:900,density:2,theme:"dark",state:initial},
  {id:"narrow",width:390,height:844,state:initial},
  {id:"small",width:280,height:844,state:initial},
  {id:"frozen_long",width:390,height:844,theme:"dark",state:{balance:"9".repeat(50),savings:"1",frozen:true}}
];
const result=await runNativeVisualReview({model:source,compositionId:"flow",cases,imageSink:(name,png)=>captures.set(name,createHash("sha256").update(png).digest("hex"))});
const {identity,...body}=result;assert.equal(identity,hashObject(body));
assert.equal(result.cases.length,5);assert.equal(result.searchComplete,true);
assert.equal(result.renderers.length,1);assert.ok(result.renderers[0].assets.some(a=>a.path==="/app.mjs"));
assert.ok(result.renderers[0].assets.some(a=>a.path==="/native-visual-composition.mjs"));
for(const c of result.cases){
  assert.equal(c.trials.length,5);
  for(const t of c.trials){
    assert.equal(t.stateUnchanged,true);
    assert.equal(t.revision,0);
    assert.equal(t.screenshot.width,c.width*c.density);
    assert.equal(t.screenshot.height,c.height*c.density);
    assert.equal(t.screenshot.sha256,captures.get(t.screenshot.filename));
    assert.equal(t.observation.stable,true);
  }
}
assert.deepEqual(result.cases.slice(0,4).map(c=>c.recommendation?.id),["0:panorama","0:controls+paired","0:paired","0:"]);
const frozen=result.cases[4];
assert.ok(frozen.recommendation);
const selected=frozen.trials.find(t=>t.id===frozen.recommendation.id);
assert.equal(selected.observation.nodes.find(n=>n.id==="move").visible,false);
assert.equal(selected.observation.nodes.find(n=>n.id==="notice").visible,true);
assert.equal(selected.observation.nodes.find(n=>n.id==="total").value,"1"+"0".repeat(50));
assert.equal(selected.assessment.metrics.controls,3);

// These constraints are mathematically consistent; the highest-weight
// variant nonetheless puts one real action form under another.
const overlap=[
  "state count:int;",
  "op increment(value:int) set count = before.count + arg.value;",
  "op reset(value:int) set count = arg.value;",
  'screen "Overlap witness";',
  'compose lab "Independent controls";',
  '  action first "Increment" increment;',
  '  action second "Reset" reset layer 1;',
  '  value current "Count" state.count;',
  "  arrange 0;",
  "    prefer overlay 20 first.top == second.top;",
  "  end;",
  "end;",
  "end;"
].join("\n");
const defective=await runNativeVisualReview({model:overlap,compositionId:"lab",cases:[{id:"overlap",width:720,height:800,state:{count:"0"}}]});
const c=defective.cases[0],bad=c.trials.find(t=>t.id==="0:overlay"),base=c.trials.find(t=>t.id==="0:");
assert.equal(bad.observation.nodes.find(n=>n.id==="lab").arrangement,"0");
assert.equal(bad.assessment.status,"findings");
assert.ok(bad.assessment.findings.some(f=>f.id==="first"&&f.code==="control-obscured"&&f.hits.some(h=>h.blocker==="second")));
assert.ok(bad.assessment.findings.some(f=>f.id==="first"&&f.code==="text-obscured"));
assert.equal(base.assessment.status,"observed-pass");
assert.equal(c.mathematicalSelection,"0:overlay");
assert.equal(c.recommendation.id,"0:");
assert.equal(c.differsFromMathematicalSelection,true);
assert.ok(c.trials.every(t=>t.stateUnchanged));

const overflow=[
  "state value:int;",
  "op set_value(n:int) set value = arg.n;",
  'screen "Overflow witness";',
  'compose lab "Overflow";',
  '  value current "Value" state.value;',
  '  text long "'+"X".repeat(250)+'";',
  "end;",
  "end;"
].join("\n");
const tooWide=await runNativeVisualReview({model:overflow,compositionId:"lab",cases:[{id:"overflow",width:320,height:600,state:{value:"1"}}]});
const witness=tooWide.cases[0];
assert.equal(witness.mathematicalSelection,"0:");
assert.equal(witness.recommendation,null);
assert.equal(witness.differsFromMathematicalSelection,true);
assert.ok(witness.trials[0].assessment.findings.some(f=>f.code==="horizontal-overflow"));
assert.ok(witness.trials[0].assessment.findings.some(f=>f.code==="text-clipped"&&f.id==="long"));
console.log(JSON.stringify({status:"passed",scenariosPassed:7,
  ledger:result.cases.map(c=>({id:c.id,recommendation:c.recommendation.id,
    passed:c.trials.filter(t=>t.assessment.status==="observed-pass").length,
    trials:c.trials.length,findings:c.trials.reduce((n,t)=>n+t.assessment.findings.length,0)})),
  overlap:{mathematicallyPlaced:true,rejected:bad.id,recommended:c.recommendation.id,
    findings:bad.assessment.findings.map(f=>({id:f.id,code:f.code})),
    reachableControls:bad.assessment.metrics.reachableControls,expectedControls:bad.assessment.metrics.controls},
  overflow:{recommended:witness.recommendation,findings:witness.trials[0].assessment.findings.map(f=>({id:f.id,code:f.code}))},
  renderedTrials:result.cases.reduce((n,c)=>n+c.trials.length,0)+c.trials.length+witness.trials.length,
  imagesRetainedOnDisk:0},null,2));

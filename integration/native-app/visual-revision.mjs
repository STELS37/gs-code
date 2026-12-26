// A full feedback round on the ordinary selected renderer, then a real
// pointer/keyboard task trace on the recommended executable model.
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync} from "node:fs";
import {rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {hashObject} from "../../src/snapshot.mjs";
import {describeNativeVisualRevision} from "../../src/native-visual-revision.mjs";
const runNativeVisualRevision = () => { throw new Error("RETIRED: legacy-archive/revise-native-visual.mjs removed; use selfhost-pure-gs/cores-bundle-29/bin/gs_visual_revision_core.elf"); };
import {createNativeHttpServer} from "../../src/native-http.mjs";
import {createChromiumSession} from "./chromium.mjs";
const source=readFileSync(new URL("../../examples/native-visual-repair.gs",import.meta.url),"utf8");
const ctx=describeNativeVisualRevision(source,"lab"),prior=ctx.arrangements[0].preferences[0];
const v=name=>({op:"var",type:"int",name}),n=value=>({op:"literal",type:"int",value:String(value)});
const binary=(op,a,b,type="int")=>({op,type,args:[a,b]}),eq=(a,b)=>binary("eq",a,b,"bool");
const proposal=edit=>({schema:"gs-code/native-visual-proposal-v1",compositionId:"lab",
  baseSourceHash:ctx.sourceHash,basePresentationHash:ctx.presentationHash,edits:[edit]});
const creative=proposal({minWidth:0,id:prior.id,expectedHash:prior.hash,replacement:{...prior.bundle,relations:[
  ...prior.bundle.relations,
  eq(v("first.left"),n(0)),eq(v("second.right"),v("frame.width")),
  eq(v("second.left"),binary("add",v("first.right"),n(12))),
  eq(binary("mul",n(3),v("first.width")),binary("mul",n(2),v("second.width")))
]}});
const regression=proposal({minWidth:0,id:"bad",expectedHash:null,replacement:{id:"bad",weight:999,relations:[
  eq(v("current.top"),v("first.top"))
]}});
const cases=[
  {id:"wide",width:1280,height:900,state:{count:"0"}},
  {id:"medium",width:650,height:850,state:{count:"123"}},
  {id:"narrow",width:390,height:850,theme:"dark",state:{count:"9".repeat(51)}}
];
const result=await runNativeVisualRevision({model:source,compositionId:"lab",cases,proposals:[creative,regression]});
const {identity,...body}=result;
assert.equal(identity,hashObject(body));
assert.equal(result.search.collisions,1);
assert.equal(result.search.generated,4);
assert.equal(result.trials.length,6);
const baseline=result.baseline.cases.map(c=>c.trials[0]);
assert.ok(baseline[0].assessment.findings.some(f=>f.code==="control-obscured"));
assert.equal(baseline[2].assessment.status,"observed-pass");
assert.ok(result.trials.some(t=>t.kind==="preserve-alignment-horizontal"&&t.comparison.status==="observed-improvement"));
const invented=result.trials.find(t=>t.id===hashObject(creative));
assert.equal(invented.comparison.status,"observed-improvement");
assert.equal(invented.comparison.cases[0].selection,"overlay");
const rejected=result.trials.find(t=>t.id===hashObject(regression));
assert.equal(rejected.comparison.status,"observed-regression");
assert.ok(rejected.comparison.cases[2].added>0);
const winner=result.trials.find(t=>t.id===result.recommendation);
assert.ok(winner);
assert.equal(winner.comparison.status,"observed-improvement");
assert.equal(winner.comparison.cleanCases,cases.length);
assert.equal(winner.comparison.newFindings,0);
assert.equal(winner.revision.changes[0].removed,0);
assert.equal(winner.comparison.cases[0].selection,"overlay");
assert.equal(winner.comparison.cases[2].selection,"");
assert.equal(describeNativeVisualRevision(result.recommendedModel,"lab").modelHash,ctx.modelHash);
for(const trial of [result.baseline,...result.trials.map(t=>t.review)])
  assert.ok(trial.cases.every(c=>c.trials[0].stateUnchanged));

// No synthetic click through hidden elements. Drive the actual repaired
// controls using Chromium's mouse and keyboard input dispatch.
const dir=mkdtempSync(path.join(tmpdir(),"gs-visual-repair-task-"));
let app,browser;
try{
  app=await createNativeHttpServer({model:result.recommendedModel,initialState:{count:"0"},storePath:":memory:",solver:"native"});
  await new Promise((resolve,reject)=>{app.server.once("error",reject);app.server.listen(0,"127.0.0.1",resolve);});
  const origin="http://127.0.0.1:"+app.server.address().port;
  browser=await createChromiumSession(path.join(dir,"chromium"));
  const {command,evaluate,wait}=browser;
  const arrange="document.querySelector('[data-node=lab] .composition-content').dataset.selection";
  const state=async()=>await(await fetch(origin+"/api/state")).json();
  const resize=async(width,expected)=>{
    await command("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false});
    await wait(arrange+"==="+JSON.stringify(expected));
  };
  await command("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await command("Page.navigate",{url:origin+"/"});
  await wait("location.origin==="+JSON.stringify(origin)+"&&document.getElementById('status')?.textContent==='Application loaded'");
  await wait(arrange+"==='overlay'");
  const click=async(selector)=>{
    const p=await evaluate("(()=>{const e=document.querySelector("+JSON.stringify(selector)+");e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:e===document.elementFromPoint(x,y)||e.contains(document.elementFromPoint(x,y))}})()");
    assert.equal(p.hit,true,selector);
    for(const type of ["mousePressed","mouseReleased"])
      await command("Input.dispatchMouseEvent",{type,x:p.x,y:p.y,button:"left",clickCount:1});
  };
  const enter=async(id,value)=>{
    const selector="[data-node="+id+"] input";
    await click(selector);
    await command("Input.dispatchKeyEvent",{type:"keyDown",key:"a",code:"KeyA",modifiers:2,windowsVirtualKeyCode:65});
    await command("Input.dispatchKeyEvent",{type:"keyUp",key:"a",code:"KeyA",modifiers:2,windowsVirtualKeyCode:65});
    await command("Input.insertText",{text:value});
    assert.equal(await evaluate("document.querySelector("+JSON.stringify(selector)+").value"),value);
  };
  await enter("first","17");
  await evaluate("window.repairInput=document.querySelector('[data-node=first] input')");
  await resize(390,"");
  assert.equal(await evaluate("window.repairInput===document.querySelector('[data-node=first] input')&&document.activeElement===window.repairInput&&window.repairInput.value==='17'"),true);
  await resize(1280,"overlay");
  assert.equal(await evaluate("window.repairInput===document.querySelector('[data-node=first] input')&&document.activeElement===window.repairInput&&window.repairInput.value==='17'"),true);
  await click("[data-node=first] [data-mode=preview]");
  await wait("document.getElementById('status').textContent.startsWith('Preview only')");
  assert.equal((await state()).revision,0);
  await click("[data-node=first] [data-mode=apply]");
  await wait("document.querySelector('[data-node=current] .value').textContent==='17'");
  assert.deepEqual((await state()).state,{count:"17"});
  await enter("second","4");
  await click("[data-node=second] [data-mode=apply]");
  await wait("document.querySelector('[data-node=current] .value').textContent==='4'");
  const final=await state();
  assert.equal(final.revision,2);assert.deepEqual(final.state,{count:"4"});
  console.log(JSON.stringify({status:"passed",renderedTrials:cases.length*(result.trials.length+1),
    baselineFindings:baseline.map(t=>t.assessment.findings.length),
    candidates:result.trials.map(t=>({kind:t.kind,status:t.comparison.status,cleanCases:t.comparison.cleanCases,
      removedFindings:t.comparison.removedFindings,newFindings:t.comparison.newFindings,
      removedRelations:t.revision.changes.reduce((n,c)=>n+c.removed,0)})),
    recommended:{kind:winner.kind,comparison:winner.comparison,changes:winner.revision.changes},
    task:{previewRevision:0,afterIncrement:"17",afterReset:"4",revision:2,retainedInputAndFocus:true}},null,2));
}finally{
  try{await browser?.close();}finally{try{await app?.close();}finally{await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}}
}

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hashObject} from "../src/snapshot.mjs";
import {nativeVisualSource} from "../src/native-visual-knowledge.mjs";
import {compileNativeApplicationModel} from "../src/native-projection.mjs";
import {describeNativeVisualRevision,applyNativeVisualProposal,proposeNativeVisualRepairs,compareNativeVisualRevisions,recommendNativeVisualRevision} from "../src/native-visual-knowledge.mjs";
const source=readFileSync(new URL("../examples/native-visual-repair.gs",import.meta.url),"utf8");
const context=describeNativeVisualRevision(source,"lab"),bundle=context.arrangements[0].preferences[0];
const variable=name=>({op:"var",type:"int",name});
const num=value=>({op:"literal",type:"int",value:String(value)});
const eq=(a,b)=>({op:"eq",type:"bool",args:[a,b]});
const proposal=edits=>({schema:"gs-code/native-visual-proposal-v1",compositionId:"lab",baseSourceHash:context.sourceHash,
  basePresentationHash:context.presentationHash,edits});
const edit=(replacement,id=bundle.id,expectedHash=bundle.hash)=>({minWidth:0,id,expectedHash,replacement});
const seal=body=>{const {identity,...rest}=body;return {...rest,identity:hashObject(rest)};};
function report(revision=context,findings=[{code:"control-obscured",id:"first",control:"button:apply",hits:[{hit:false,blocker:"second"}]}],selection="overlay"){
  return seal({schema:"gs-code/native-visual-review-v1",mode:"selected",compositionId:"lab",
    sourceHash:revision.sourceHash,presentationHash:revision.presentationHash,modelHash:revision.modelHash,semanticHash:revision.semanticHash,
    environment:{browser:"test"},cases:[{id:"wide",width:1000,height:800,density:1,theme:"light",trials:[{stateHash:"exact",revision:0,
      renderer:"same",stateUnchanged:true,assessment:{status:findings.length?"findings":"observed-pass",findings},
      observation:{nodes:[{id:"lab",visible:true,selection,arrangement:"0"}]}}]}]});
}
test("addressed preference edits are atomic, preserve required relations and domain semantics",()=>{
  const parsed=nativeVisualSource(source),before=structuredClone(parsed);
  const extra={id:"novel",weight:3,relations:[eq(variable("current.width"),num(300))]};
  const next=applyNativeVisualProposal(parsed,proposal([edit({...bundle.bundle,weight:19}),edit(extra,"novel",null)]));
  assert.deepEqual(parsed,before);
  assert.equal(next.modelHash,context.modelHash);assert.equal(next.semanticHash,context.semanticHash);
  assert.notEqual(next.sourceHash,context.sourceHash);assert.notEqual(next.presentationHash,context.presentationHash);
  assert.deepEqual(next.changes.map(c=>[c.retained,c.removed,c.added]),[[3,0,0],[0,0,1]]);
  const revised=describeNativeVisualRevision(next.model,"lab");
  assert.deepEqual(revised.arrangements[0].required,context.arrangements[0].required);
  assert.equal(revised.arrangements[0].preferences[1].id,"novel");
  assert.deepEqual(compileNativeApplicationModel(next.model).graph,compileNativeApplicationModel(source).graph);
  const removed=applyNativeVisualProposal(source,proposal([edit(null)]));
  assert.equal(describeNativeVisualRevision(removed.model,"lab").arrangements[0].preferences.length,0);
  assert.equal(removed.changes[0].removed,3);
});
test("stale or invalid proposal targets fail without partial updates",()=>{
  const valid=proposal([edit({...bundle.bundle,weight:21})]);
  for(const p of [{...valid,baseSourceHash:"stale"},{...valid,basePresentationHash:"stale"},proposal([edit(null,"absent","stale")]),
    proposal([edit(null),edit(null)]),proposal([edit({...bundle.bundle,id:"other"})]),proposal([edit({...bundle.bundle,relations:[eq(variable("missing.left"),num(0))]})])])
    assert.throws(()=>applyNativeVisualProposal(source,p),/visual revision|composition/);
  const next=applyNativeVisualProposal(source,valid);
  assert.throws(()=>applyNativeVisualProposal(next.model,valid),/stale/);
});
test("collision witnesses generate local alternatives preserving other relations",()=>{
  const baseline=report(),search=proposeNativeVisualRepairs(source,baseline);
  assert.equal(search.collisions,1);assert.equal(search.generated,4);assert.equal(search.proposals.length,4);
  for(const c of search.proposals){
    assert.equal(c.revision.modelHash,context.modelHash);
    const after=describeNativeVisualRevision(c.revision.model,"lab");
    assert.deepEqual(after.arrangements[0].required,context.arrangements[0].required);
    const b=after.arrangements[0].preferences[0].bundle;
    assert.equal(b.weight,20);
    assert.ok(b.relations.some(r=>hashObject(r)===hashObject(bundle.bundle.relations[1])));
    assert.ok(b.relations.some(r=>hashObject(r)===hashObject(bundle.bundle.relations[2])));
  }
  assert.equal(search.proposals.filter(p=>p.revision.changes[0].removed===0).length,2);
  assert.equal(search.truncated,false);
  const limited=proposeNativeVisualRepairs(source,baseline,{budget:0});
  assert.deepEqual(limited.proposals,[]);assert.equal(limited.truncated,true);
  const partial=proposeNativeVisualRepairs(source,baseline,{budget:2});
  assert.equal(partial.generated,2);assert.equal(partial.truncated,true);
  assert.equal(proposeNativeVisualRepairs(source,report(context,[])).collisions,0);
  assert.throws(()=>proposeNativeVisualRepairs(source,{...baseline,sourceHash:"stale"}),/review identity/);
  assert.throws(()=>proposeNativeVisualRepairs(source,seal({...baseline,sourceHash:"stale"})),/stale review/);
});
test("revision comparison detects new findings and rejects incomparable evidence",()=>{
  const baseline=report(),search=proposeNativeVisualRepairs(source,baseline),revision=search.proposals[0].revision;
  const after=report(revision,[]),good=compareNativeVisualRevisions(baseline,after,revision);
  assert.equal(good.status,"observed-improvement");assert.equal(good.removedFindings,1);assert.equal(good.newFindings,0);
  const bad=compareNativeVisualRevisions(baseline,report(revision,[{code:"horizontal-overflow"}]),revision);
  assert.equal(bad.status,"observed-regression");assert.equal(bad.newFindings,1);
  const changed=structuredClone(after);changed.cases[0].trials[0].stateHash="other";
  assert.throws(()=>compareNativeVisualRevisions(baseline,seal(changed),revision),/incomparable case/);
  assert.throws(()=>compareNativeVisualRevisions(baseline,after,{...revision,baseSourceHash:"stale"}),/incomparable revision/);
  const trial={id:"good",revision,comparison:good},other={id:"bad",revision,comparison:bad};
  assert.equal(recommendNativeVisualRevision([other,trial]),"good");
  assert.equal(recommendNativeVisualRevision([other]),null);
});

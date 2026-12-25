import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {hashObject} from "../src/snapshot.mjs";
import {describeNativeVisualRevision,proposeNativeVisualRepairs} from "../src/native-visual-knowledge.mjs";
import {openNativeVisualKnowledge,learnNativeVisualRecipe,suggestNativeVisualRecipes,observeNativeVisualRecipe} from "../src/native-visual-knowledge.mjs";

const source=readFileSync(new URL("../examples/native-visual-repair.gs",import.meta.url),"utf8");
const renamed=source.replaceAll(/\bfirst\b/g,"zeta").replaceAll(/\bsecond\b/g,"alpha")
  .replaceAll(/\boverlay\b/g,"alignment").replaceAll(/\blab\b/g,"workspace")
  .replaceAll(/\bcount\b/g,"quantity").replaceAll(/\bincrement\b/g,"increase").replaceAll(/\breset\b/g,"restore");
const seal=body=>{const {identity,...rest}=body;return {...rest,identity:hashObject(rest)};};
function evidenceReport(ctx,{compositionId=ctx.compositionId,ids=["first","second"],selected="overlay",finding=true,stateHash="sample",extra=[]}={}){
  const findings=[...(finding?[{code:"control-obscured",id:ids[0],control:"button:apply",hits:[{hit:false,blocker:ids[1]}]}]:[]),...extra];
  return seal({schema:"gs-code/native-visual-review-v1",mode:"selected",compositionId,
    sourceHash:ctx.sourceHash,presentationHash:ctx.presentationHash,modelHash:ctx.modelHash,semanticHash:ctx.semanticHash,
    environment:{browser:"unit-test"},cases:[{id:"wide",width:1280,height:900,density:1,theme:"light",trials:[{
      renderer:"test",stateHash,revision:0,stateUnchanged:true,assessment:{status:findings.length?"findings":"observed-pass",findings},
      observation:{nodes:[{id:compositionId,visible:true,selection:selected,arrangement:"0"}]}}]}]});
}
function donor(){
  const ctx=describeNativeVisualRevision(source,"lab"),before=evidenceReport(ctx);
  const candidate=proposeNativeVisualRepairs(source,before).proposals.find(p=>p.kind==="preserve-alignment-horizontal");
  const review=evidenceReport(candidate.revision,{compositionId:"lab",finding:false});
  const trial={...candidate,review};
  const learned=learnNativeVisualRecipe(source,before,trial);
  assert.ok(learned);
  return {learned,before,trial};
}
function storeFor(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-visual-knowledge-unit-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return {dir,store:openNativeVisualKnowledge(dir)};
}
test("portable learned delta follows declaration roles rather than identifier spelling",t=>{
  const {store}=storeFor(t),{learned}=donor();
  assert.equal(learned.recipe.remove.length,0);assert.equal(learned.recipe.add.length,4);
  assert.equal(learned.evidence.result,"improved");assert.equal(learned.evidence.active,1);
  const wire=JSON.stringify(learned.recipe);
  for(const name of ["first.","second.","Increment","Reset","count","overlay"])assert.ok(!wire.includes(name),name);
  const saved=store.record(learned);
  assert.equal(saved.status,"stored");
  const target=renamed;
  const ctx=describeNativeVisualRevision(target,"workspace"),baseline=evidenceReport(ctx,{ids:["zeta","alpha"],selected:"alignment"});
  const result=suggestNativeVisualRecipes(target,baseline,store);
  assert.equal(result.proposals.length,1);
  const p=result.proposals[0],next=describeNativeVisualRevision(p.revision.model,"workspace");
  assert.equal(next.modelHash,ctx.modelHash);
  assert.deepEqual(next.arrangements[0].required,ctx.arrangements[0].required);
  assert.equal(next.arrangements[0].preferences[0].bundle.relations.length,7);
  assert.ok(JSON.stringify(p.proposal).includes("zeta.left"));
  assert.ok(JSON.stringify(p.proposal).includes("alpha.right"));
  assert.ok(!JSON.stringify(p.proposal).includes("role0."));
  assert.equal(p.knowledge.support,1);
});
test("native journal deduplicates evidence, records contradictory local results and retires forgotten recipe",t=>{
  const {dir,store}=storeFor(t),{learned,before,trial}=donor();
  const a=store.record(learned),other=openNativeVisualKnowledge(dir);
  assert.equal(other.describe().recipes,1);
  const repeat={...learned,evidence:{...learned.evidence,before:"a".repeat(64),after:"b".repeat(64)}};
  assert.equal(other.record(repeat).status,"reused");
  assert.equal(other.describe().receipts,1);
  const bad=evidenceReport(trial.revision,{compositionId:"lab",finding:true,extra:[{code:"horizontal-overflow"}]});
  const negative=observeNativeVisualRecipe(source,before,{...trial,review:bad},learned.recipe);
  assert.equal(negative.evidence.result,"regressed");
  assert.equal(other.record(negative).status,"stored");
  assert.equal(store.describe().receipts,1);
  const ctx=describeNativeVisualRevision(source,"lab"),baseline=evidenceReport(ctx);
  assert.equal(suggestNativeVisualRecipes(source,baseline,store).proposals.length,0);
  assert.equal(store.record(learned).status,"stored"); // new evidence can change the conclusion
  assert.equal(suggestNativeVisualRecipes(source,baseline,other).proposals.length,1);
  const result=other.forget(a.id);
  assert.equal(result.status,"forgotten");assert.ok(result.retired.removed>=1);
  assert.equal(store.describe().recipes,0);
  assert.equal(openNativeVisualKnowledge(dir).describe().receipts,0);
  assert.equal(store.forget(a.id).status,"absent");
});
test("geometry recipe cannot remove target-specific relations and mismatch does not produce a lead",t=>{
  const {store}=storeFor(t),{learned}=donor();store.record(learned);
  const target=renamed.replace("alpha.width >= 400;","alpha.width >= 400;\n      quantity_invalid_placeholder");
  const good=target.replace("quantity_invalid_placeholder","current.width >= 100;");
  const ctx=describeNativeVisualRevision(good,"workspace"),before=evidenceReport(ctx,{ids:["zeta","alpha"],selected:"alignment"});
  const proposal=suggestNativeVisualRecipes(good,before,store).proposals[0];
  assert.equal(proposal.revision.changes[0].retained,4);
  const different=good.replace("gap 12","gap 18");
  const changed=describeNativeVisualRevision(different,"workspace");
  assert.equal(suggestNativeVisualRecipes(different,evidenceReport(changed,{ids:["zeta","alpha"],selected:"alignment"}),store).proposals.length,0);
});

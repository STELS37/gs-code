import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeTask,createNativeVerifier} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {relativeGoalTransitions} from "../src/evolution-chain.mjs";
import {shareEncodedNativeExpressionGraph,nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";
import {composePortableRecipes,portablePatternRoot} from "../src/evolution-composition.mjs";

const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const fixture=t=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-portable-composition-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
};
async function session(program,research,run){
  const s=await createNativeEditSession({program,research,solver:"native",proofSpace:false});
  try{return await run(s);}finally{await s.close();}
}
async function publish(store,before,after,goal,catalog){
  const program=graph(before),candidate=graph(after);
  return session(program,store,async s=>{
    const target={function:"f",section:"body",path:[]};
    const node=await s.inspect({expectedRevision:0,target});
    const p=await s.preview({expectedRevision:0,intendedChanges:["f"],goals:[goal],
      operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,
        expression:candidate.functions.find(f=>f.name==="f").body}]});
    assert.equal(p.taskGoals.status,"proven",JSON.stringify(p.taskGoals));
    const accepted=await s.accept({expectedRevision:0,id:p.id});
    assert.equal(accepted.learnedKnowledge.status,"recorded",JSON.stringify(accepted.learnedKnowledge));
    assert.equal(accepted.learnedKnowledge.inserted,1);
    const [id]=accepted.learnedKnowledge.records;
    const exported=store.exportBundle(id);
    assert.equal(exported.records.length,1);
    store.publishKnowledge({directory:catalog,records:[id]});
    return id;
  });
}
const declaration="fn f(x:int)->int=";
const factorGoal="f=before.result*3+before.result*5";
const squareGoal="f=before.result*before.result+2*before.result+1";
async function rules(root){
  const first=openEvolutionStore(path.join(root,"author-a")),second=openEvolutionStore(path.join(root,"author-b")),
    receiver=openEvolutionStore(path.join(root,"receiver")),catalog=path.join(root,"catalog");
  const a=await publish(first,declaration+"x+1;",declaration+"(x+1)*(3+5);",factorGoal,catalog);
  const b=await publish(second,declaration+"x+1;",declaration+"((x+1)+1)*((x+1)+1);",squareGoal,catalog);
  assert.notEqual(a,b);
  assert.equal((await receiver.sync({peer:catalog,scope:"knowledge"})).knowledgeChecked,2);
  for(const kind of ["program","experiment","evidence"])assert.equal(receiver.find({kind,limit:0}).total,0);
  return {a,b,receiver,catalog};
}
const inner="(before.result*7+before.result*11)";
const expression=inner+"*"+inner+"+2*"+inner+"+1";
const expectedBody="((q*q+10)*(7+11)+1)*((q*q+10)*(7+11)+1)";
const request={expectedRevision:0,goals:["invoice="+expression],maxCandidates:1,maxSites:1,maxIterations:6,maxTopologySteps:4000};
test("two independent portable identities synthesize a new algorithm and publish it as a third universal rule",async t=>{
  const root=fixture(t),{a,b,receiver}=await rules(root),program=graph("fn invoice(q:int)->int=q*q+10; fn untouched(q:int)->int=q*3;");
  assert.equal(receiver.find({kind:"learned",limit:0}).total,2);
  let composite;
  await session(program,receiver,async s=>{
    const result=await s.repair(request);
    assert.equal(result.status,"solution",JSON.stringify(result));
    assert.equal(result.candidatesTried,1);
    const selected=result.knowledgeReuse.selected;
    assert.equal(selected.match,"chained",JSON.stringify(selected));
    assert.equal(selected.chains[0].method,"portable-dag");
    assert.equal(selected.chains[0].length,2);
    assert.deepEqual(selected.learnedSources.map(r=>r.record).sort(),[a,b].sort());
    assert.deepEqual(selected.sources,[]);
    const steps=selected.learnedSources.flatMap(r=>r.roles);
    assert.deepEqual(steps.map(r=>r.step).sort(),[0,1]);
    assert.ok(steps.every(r=>r.vertex&&r.replacement));
    const c=selected.chains[0].composition;
    assert.ok(c.nodesAfter<c.nodesBefore,JSON.stringify(c));
    const candidate=validateNativeProgram((await s.export({expectedRevision:0,id:result.preview.id,format:"ir"})).program);
    assert.equal(candidate.functions.find(f=>f.name==="invoice").semanticHash,
      graph("fn invoice(q:int)->int="+expectedBody+";").functions[0].semanticHash);
    assert.equal(runNativeProgram(candidate,"invoice",{q:2}),(14n*18n+1n)**2n);
    assert.equal(runNativeProgram(candidate,"untouched",{q:3}),9n);
    const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
    try{assert.equal((await verifier.verifyGoals(program,candidate,request.goals)).status,"proven");}
    finally{await verifier.close();}
    assert.equal(receiver.find({kind:"learned",limit:0}).total,2);
    const accepted=await s.accept({expectedRevision:0,id:result.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"recorded",JSON.stringify(accepted));
    assert.equal(accepted.learnedKnowledge.inserted,1);
    composite=accepted.learnedKnowledge.records[0];
    t.diagnostic(JSON.stringify({originalVertices:c.nodesBefore,composedVertices:c.nodesAfter,steps:c.steps,
      searchWork:selected.chainSearchSteps,sourceExperiments:0,verifiedCandidateCount:result.candidatesTried}));
  });
  assert.equal(receiver.find({kind:"learned",limit:0}).total,3);
  for(const kind of ["program","experiment","evidence"])assert.equal(receiver.find({kind,limit:0}).total,0);
  const fourth=openEvolutionStore(path.join(root,"fourth"));
  assert.equal((await fourth.importBundle(receiver.exportBundle(composite))).knowledgeChecked,1);
  const other=graph("fn invoice(q:int)->int=q+20;");
  await session(other,fourth,async s=>{
    const r=await s.repair({...request,maxTopologySteps:1,maxIterations:1});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.knowledgeReuse.selected.match,"parametric");
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[composite]);
  });
});

test("shared subgraphs are composed once, alternative orders converge and reviewed rules disappear from a warm lookup",async t=>{
  const {a,b,receiver}=await rules(fixture(t));
  const program=graph("fn invoice(q:int)->int=q*q+10; fn credit(q:int)->int=q+20;"),
    goals=["invoice="+expression,"credit="+expression];
  const typed=compileNativeTask(program,goals).goals;
  const query={program,goals:typed,maxSites:2,limit:1,maxIterations:6,maxTopologySteps:4000};
  const first=[...receiver.repairCandidates(query)][0];
  assert.equal(first.chains.length,2);
  assert.equal(first.chainRecipesDerived,1);
  assert.equal(first.chains[0].transformation,first.chains[1].transformation);
  assert.equal(first.learnedSources.length,2);
  const fn=program.functions.find(f=>f.name==="invoice"),target=shareEncodedNativeExpressionGraph(
    relativeGoalTransitions(typed.filter(g=>g.function==="invoice"),fn)[0].graph)[0];
  const recipes=[a,b].map(id=>({id,recipe:receiver.get(id).body}));
  const matches=shape=>recipes.filter(r=>portablePatternRoot(r.recipe)===shape);
  let work=0;
  const derived=[...composePortableRecipes(target,fn,matches,{maxIterations:2,step:(n=1)=>(work+=n)<=4000})];
  const complete=derived.filter(r=>r.chain.length===2);
  assert.equal(complete.length,1,"two rewrite orders must converge on one shared graph");
  assert.equal(new Set(complete[0].chain.map(r=>r.origin.learned)).size,2);
  assert.ok(nativeExpressionGraphStats(complete[0].template).nodes<complete[0].composition.nodesBefore);
  receiver.reviewKnowledge({target:a,state:"discarded",reason:"Test local knowledge withdrawal"});
  const withdrawn=[...receiver.repairCandidates(query)][0];
  assert.ok(!withdrawn?.learnedSources?.some(r=>r.record===a));
  receiver.reviewKnowledge({target:a,state:"active",reason:"Restore the verified transformation"});
  const restored=[...receiver.repairCandidates(query)][0];
  assert.equal(restored.patch,first.patch);
});

test("closed non-ring algorithms can compose with parametric arithmetic identities",async t=>{
  const root=fixture(t),author=openEvolutionStore(path.join(root,"author")),
    receiver=openEvolutionStore(path.join(root,"receiver")),catalog=path.join(root,"catalog");
  const a=await publish(author,declaration+"x+1;",declaration+"(x+1)*(3+5);",factorGoal,catalog);
  const b=await publish(author,declaration+"x+1;",declaration+"(x+1)>=0?(x+1):-(x+1);",
    "f=before.result<0?-before.result:before.result",catalog);
  assert.equal(author.get(b).body.schema,"gs-code/evolution-algorithm-v1");
  assert.equal((await receiver.sync({peer:catalog,scope:"knowledge"})).knowledgeChecked,2);
  const program=graph("fn invoice(q:int)->int=q-12;");
  await session(program,receiver,async s=>{
    const goals=["invoice="+inner+"<0?-"+inner+":"+inner];
    const r=await s.repair({...request,goals});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.equal(r.knowledgeReuse.selected.chains[0].method,"portable-dag");
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record).sort(),[a,b].sort());
    const candidate=validateNativeProgram((await s.export({expectedRevision:0,id:r.preview.id,format:"ir"})).program);
    assert.equal(runNativeProgram(candidate,"invoice",{q:2}),180n);
    assert.equal(runNativeProgram(candidate,"invoice",{q:14}),36n);
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative,runNativeProgram,validateNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {compileNativeTask,createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {nativeExpressionGraphStats} from "../src/native-expression-graph.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore,bundleSchema,readEvolutionCatalog} from "../src/evolution.mjs";
import {acceptedAlgorithmAlternatives,verifyAlgorithmRecipe,algorithmSchema} from "../src/evolution-algorithm.mjs";
import {hashObject} from "../src/snapshot.mjs";

const graph=code=>compileNative(code,{schema:nativeGraphSchema});
const fixture=t=>{
  const root=mkdtempSync(path.join(tmpdir(),"gs-algorithm-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
};
const spec=(value,cap)=>"("+value+"<0?-("+value+"):"+value+")>"+cap+"?"+cap+":("+value+"<0?-("+value+"):"+value+")";
const relativeGoal=(fn,cap)=>fn+"="+spec("before.result",cap);
const absoluteGoal=(fn,input,cap)=>fn+"="+spec(input,cap);

function source({entry="score",arg="x",cap="c",base="x+1",names=["magnitude","limit"],absolute=false}={}){
  const [magnitude,limit]=names;
  const helpers="fn "+magnitude+"(v:int)->int=v>=0?v:-v; fn "+limit+"(v:int,m:int)->int=m<v?m:v; ";
  const declaration="fn "+entry+"("+arg+":int,"+cap+":int)->int=";
  const before=graph(helpers+declaration+base+";"),after=graph(helpers+declaration+limit+"("+magnitude+"("+(absolute?arg:base)+"),"+cap+");");
  return {before,after,entry,goal:absolute?absoluteGoal(entry,arg,cap):relativeGoal(entry,cap)};
}
function extract({before,after,goal}){
  return [...acceptedAlgorithmAlternatives(before,after,compileNativeTask(before,[goal]).goals)].flat();
}
async function accept(example,store){
  const {before,after,goal,entry}=example;
  const session=await createNativeEditSession({program:before,research:store,solver:"native",proofSpace:false});
  try{
    const target={function:entry,section:"body",path:[]},node=await session.inspect({expectedRevision:0,target});
    const preview=await session.preview({expectedRevision:0,intendedChanges:[entry],goals:[goal],
      operations:[{kind:"replace-expression",target,expectedNode:node.nodeHash,
        expression:after.functions.find(f=>f.name===entry).body}]});
    assert.equal(preview.taskGoals.status,"proven",JSON.stringify(preview.taskGoals));
    assert.equal(store.find({kind:"learned",limit:0}).total,0);
    return await session.accept({expectedRevision:0,id:preview.id});
  }finally{await session.close();}
}
test("closed multi-helper algorithm has one positional identity across source names and original bodies",async()=>{
  const a=source(),b=source({entry:"billing",arg:"q",cap:"max",base:"q*q+10",names:["abs_other","ceiling_other"]});
  const [one]=extract(a),[two]=extract(b);
  assert.equal(one.schema,algorithmSchema);assert.deepEqual(one,two);
  assert.equal(one.relative,true);assert.notDeepEqual(one.pattern,one.template);
  assert.ok(one.template.nodes.some(n=>n.op==="if"));
  assert.ok(one.template.nodes.every(n=>!n.callee));
  assert.equal(await verifyAlgorithmRecipe(one),true);
  // The derivation keeps the original computation as a symbolic input.
  assert.ok(one.template.nodes.some(n=>n.name==="$base"));
  assert.ok(!JSON.stringify(one).includes("magnitude"));
  const stats=nativeExpressionGraphStats(one.template);
  assert.ok(stats.expandedNodes>stats.nodes);
});
test("a portable learned algorithm solves a new conjunction with independent exact proofs and no helper declarations",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"a")),b=openEvolutionStore(path.join(root,"b")),
    catalog=path.join(root,"catalog");
  const learned=await accept(source(),a);
  assert.equal(learned.learnedKnowledge.status,"recorded");
  assert.equal(learned.learnedKnowledge.inserted,1);
  const key=learned.learnedKnowledge.records[0];
  assert.equal(a.get(key).body.schema,algorithmSchema);
  a.publishKnowledge({directory:catalog});
  assert.deepEqual(readEvolutionCatalog(catalog).records.map(r=>r.id),[key]);
  assert.equal((await b.sync({peer:catalog,scope:"knowledge"})).knowledgeChecked,1);
  for(const kind of ["program","experiment","evidence"])assert.equal(b.find({kind,limit:0}).total,0);
  // Same mathematical algorithm, independent role bindings in a new task.
  const program=graph("fn invoice(q:int,m:int)->int=q*q+10; fn credit(p:int,cap:int)->int=p-12; fn untouched(x:int)->int=x*3;");
  const goals=[relativeGoal("invoice","m"),relativeGoal("credit","cap")];
  const s=await createNativeEditSession({program,research:b,solver:"native",proofSpace:false});
  try{
    const request={expectedRevision:0,goals,maxSites:2,maxCandidates:1,maxTopologySteps:1,maxIterations:1};
    const result=await s.repair(request);
    assert.equal(result.status,"solution",JSON.stringify(result));
    assert.equal(result.candidatesTried,1);assert.equal(result.knowledgeReuse.selected.match,"algorithm");
    assert.equal(result.knowledgeReuse.selected.algorithms.length,2);
    assert.equal(new Set(result.knowledgeReuse.selected.algorithms.map(r=>r.identity)).size,1);
    assert.deepEqual(result.knowledgeReuse.selected.learnedSources.map(r=>r.record),[key]);
    const candidate=validateNativeProgram((await s.export({expectedRevision:0,id:result.preview.id,format:"ir"})).program);
    assert.deepEqual(candidate.functions.map(f=>f.name),program.functions.map(f=>f.name));
    assert.equal(runNativeProgram(candidate,"invoice",{q:3,m:13}),13n);
    assert.equal(runNativeProgram(candidate,"credit",{p:3,cap:20}),9n);
    assert.equal(runNativeProgram(candidate,"credit",{p:3,cap:4}),4n);
    assert.equal(runNativeProgram(candidate,"untouched",{x:3}),9n);
    const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
    try{
      const report=await verifier.verifyGoals(program,candidate,goals);
      assert.equal(report.status,"proven");
      assert.equal(report.goals.find(g=>g.function==="invoice").method,"universal-parameter-substitution");
      assert.equal(report.universalChecked,1);
      assert.equal(report.universalReused,1);
      const typed=compileNativeTask(program,goals).goals;
      for(const goal of typed){
        const selector={kind:"goal",goal},cert=await verifier.relationCertificate(program,candidate,selector);
        assert.equal(cert.status,"available");
        assert.equal(verifyNativeRelationCertificate(program,candidate,selector,cert.certificate).status,"verified");
        if(goal.function==="invoice"){
          assert.equal(cert.certificate.method,"relative-result-abstraction");
          const forged=structuredClone(cert.certificate);
          forged.refutation.branches.pop();
          assert.equal(verifyNativeRelationCertificate(program,candidate,selector,forged).status,"rejected");
          const altered=graph("fn invoice(q:int,m:int)->int=q*q+11; fn credit(p:int,cap:int)->int=p-12; fn untouched(x:int)->int=x*3;");
          assert.equal(verifyNativeRelationCertificate(altered,candidate,selector,cert.certificate).status,"rejected");
        }
      }
    }finally{await verifier.close();}
    const accepted=await s.accept({expectedRevision:0,id:result.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"reused");assert.equal(accepted.learnedKnowledge.checks,0);
    assert.equal(b.find({kind:"learned",limit:0}).total,1);
    assert.equal((await s.run({expectedRevision:1,function:"credit",arguments:{p:3,cap:4}})).value,"4");
  }finally{await s.close();}
});
test("absolute specifications can select a learned algorithm independently of the receiver's old implementation",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"a"));
  const example=source({absolute:true,base:"0"}),result=await accept(example,a);
  const key=result.learnedKnowledge.records[0],recipe=a.get(key).body;
  assert.equal(recipe.relative,false);assert.ok(recipe.template.nodes.every(n=>n.name!=="$base"));
  const s=await createNativeEditSession({program:graph("fn desired(v:int,limit:int)->int=v*v+7;"),research:a,solver:"native",proofSpace:false});
  try{
    const found=await s.repair({expectedRevision:0,goals:[absoluteGoal("desired","v","limit")],maxCandidates:1,maxIterations:1});
    assert.equal(found.status,"solution",JSON.stringify(found));assert.equal(found.knowledgeReuse.selected.match,"algorithm");
    assert.deepEqual(found.knowledgeReuse.selected.learnedSources.map(x=>x.record),[key]);
    const saved=await s.accept({expectedRevision:0,id:found.preview.id});
    assert.equal(saved.learnedKnowledge.status,"reused");
    assert.equal((await s.run({expectedRevision:1,function:"desired",arguments:{v:-20,limit:7}})).value,"7");
  }finally{await s.close();}
});
function forged(record,modify){
  const r=structuredClone(record);modify(r.body);
  r.body.identity=hashObject([algorithmSchema,r.body.signature,r.body.relative,r.body.pattern,r.body.template]);
  const {id:old,...base}=r;return {...base,id:hashObject(base)};
}
test("source-context preconditions do not establish a universal algorithm; false imported identities are rejected",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"a")),b=openEvolutionStore(path.join(root,"b"));
  const candidate=source(),[recipe]=extract(candidate);
  const wrong=structuredClone(recipe);wrong.template.nodes[wrong.template.roots[0]].args.reverse();
  wrong.identity=hashObject([algorithmSchema,wrong.signature,wrong.relative,wrong.pattern,wrong.template]);
  assert.equal(await verifyAlgorithmRecipe(wrong),false);
  const saved=await accept(candidate,a),record=a.get(saved.learnedKnowledge.records[0]);
  // Reverse the actual cap branch without changing the independent
  // specification, and recompute all content identities.
  const falseRule=forged(record,body=>{
    const n=body.template.nodes[body.template.roots[0]];[n.args[1],n.args[2]]=[n.args[2],n.args[1]];
  });
  await assert.rejects(b.importBundle({schema:bundleSchema,records:[record,falseRule]}),/learned transformation did not reproduce/);
  assert.equal(b.find({kind:"learned",limit:0}).total,0);
  const wrongMetadata=forged(record,body=>{body.inputTypes[0]="bool";});
  await assert.rejects(b.importBundle({schema:bundleSchema,records:[wrongMetadata]}),/learned transformation did not reproduce/);
  // A partial callee must not be inlined by dropping its precondition.
  const prefix="fn partial(v:int)->int requires v>=0=v; fn f(x:int,c:int)->int requires x>=0=";
  const before=graph(prefix+"0;"),after=graph(prefix+"partial(x)>c?c:partial(x);"),goal="f=x>c?c:x";
  const v=await createNativeVerifier({solver:"native",proofSpace:false});
  try{assert.equal((await v.verifyGoals(before,after,[goal])).status,"proven");}finally{await v.close();}
  assert.deepEqual(extract({before,after,goal}),[]);
  assert.ok(falseRule.id!==record.id);
});
test("learned algorithm cannot bypass a receiver's contracts or unaffected callers",async t=>{
  const a=openEvolutionStore(path.join(fixture(t),"a")),saved=await accept(source({absolute:true,base:"0"}),a);
  assert.equal(saved.learnedKnowledge.status,"recorded");
  for(const code of [
    "fn f(x:int,c:int)->int ensures result==x=x;",
    "fn f(x:int,c:int)->int=x; fn caller(x:int,c:int)->int=f(x,c);"
  ]){
    const program=graph(code),s=await createNativeEditSession({program,research:a,solver:"native",proofSpace:false});
    try{
      const result=await s.repair({expectedRevision:0,goals:[absoluteGoal("f","x","c")],maxCandidates:1,maxIterations:1});
      assert.notEqual(result.status,"solution",JSON.stringify(result));
      assert.equal(result.attempts[0].match,"algorithm");
      assert.equal(result.knowledgeReuse.selected,undefined);
      assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
    }finally{await s.close();}
  }
});

test("captured historical calls are not copied, and changed historical callees cannot masquerade as the original result",async()=>{
  const a=source(),prefix="fn old_value(x:int)->int=x+1; fn magnitude(v:int)->int=v>=0?v:-v; fn limit(v:int,m:int)->int=m<v?m:v; ";
  const before=graph(prefix+"fn score(x:int,c:int)->int=old_value(x);");
  const after=graph(prefix+"fn score(x:int,c:int)->int=limit(magnitude(old_value(x)),c);");
  const goal=relativeGoal("score","c");
  assert.deepEqual(extract({before,after,goal}),extract(a));
  const changed=graph(prefix.replace("x+1;","x+2;")+"fn score(x:int,c:int)->int=limit(magnitude(old_value(x)),c);");
  const [recipe]=extract({before,after:changed,goal});
  assert.ok(recipe);
  assert.ok(recipe.template.nodes.every(n=>n.name!=="$base"));
  assert.equal(await verifyAlgorithmRecipe(recipe),false);
});

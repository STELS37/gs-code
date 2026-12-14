import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeTask,createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {compileGeneralizedRecipe} from "../src/evolution-generalize.mjs";
import {compileParametricTransitions,verifyParametricTransition,instantiateParametricTransition} from "../src/evolution-parametric.mjs";
import {relativeGoalTransitions} from "../src/evolution-chain.mjs";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";
import {hashObject} from "../src/snapshot.mjs";

const graph=s=>compileNative(s,{schema:nativeGraphSchema}),wire=s=>exportNativeProgramGraph(graph(s));
const proposal=problem=>({area:"agent",problem,hypothesis:"A verified return transformation can establish a universal typed integer-ring identity."});
const origin="fn f(x:int,k:int)->int = x+1;";
const learned=n=>"fn f(x:int,k:int)->int = ((x+1)+"+n+")*"+n+";";
const goals=n=>["f=(before.result+"+n+")*"+n];
const recipe=(before,after,task)=>compileGeneralizedRecipe(before,after,compileNativeTask(before,task).goals,
  {operations:[{target:{function:"f",section:"body",path:[]}}]});
const root= (program,task)=>relativeGoalTransitions(compileNativeTask(program,task).goals,program.functions[0])[0];

test("one canonical recipe proves independent parameters, binds repeated subgraphs and rejects a forged identity",()=>{
  const before=graph(origin),one=compileParametricTransitions(recipe(before,graph(learned(3)),goals(3))),
    two=compileParametricTransitions(recipe(before,graph(learned(7)),goals(7)));
  assert.equal(one.length,1);assert.equal(two.length,1);
  assert.equal(one[0].identity,two[0].identity);
  assert.equal(one[0].parameters,1);assert.equal(verifyParametricTransition(one[0]),true);
  const program=graph("fn total(q:int,fee:int)->int = q*q+10;");
  const yes=root(program,["total=(before.result+fee*2)*(fee*2)"]);
  const no=root(program,["total=(before.result+fee*2)*7"]);
  const candidate=instantiateParametricTransition(one[0],program,program.functions[0],yes);
  assert.ok(candidate);assert.equal(candidate.parametric.identity,one[0].identity);
  assert.equal(instantiateParametricTransition(one[0],program,program.functions[0],no),undefined);
  const invalid=structuredClone(one[0]);
  invalid.template.nodes[invalid.template.roots[0]].op="add";
  invalid.identity=hashObject([invalid.schema,invalid.signature,invalid.pattern,invalid.template]);
  assert.equal(verifyParametricTransition(invalid),false);
});

test("a true source example is not evidence of a universal parametric equality",async t=>{
  const before=graph(origin),after=graph("fn f(x:int,k:int)->int = (x+1)+3+3;");
  const task=["f=before.result+3*2"];
  const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
  try{assert.equal((await verifier.verifyGoals(before,after,task)).status,"proven");}
  finally{await verifier.close();}
  const generalized=recipe(before,after,task);
  assert.ok(generalized?.roles[0].relative);
  assert.deepEqual(compileParametricTransitions(generalized),[]);
});

function fixture(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-parametric-reuse-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
async function session(program,research,run){
  const s=await createNativeEditSession({program,research,solver:"native",proofSpace:false});
  try{return await run(s);}finally{await s.close();}
}
test("one imported parametric identity solves three independent new tasks and their certificates remain independently verifiable",async t=>{
  const dir=fixture(t),author=openEvolutionStore(path.join(dir,"author")),
    peer=openEvolutionStore(path.join(dir,"peer"));
  const saved=await author.contribute({proposal:proposal("Repeated coefficient transformation"),baseline:wire(origin),candidate:wire(learned(3)),goals:goals(3)});
  assert.equal(saved.status,"positive");
  const catalog=path.join(dir,"catalog");writeEvolutionCatalog(catalog,author.exportBundle(saved.proposal));
  assert.equal((await peer.sync({peer:catalog})).divergentReceipts,0);
  const names=["invoice","fee","capacity"],bodies=["q*2+1","q+10","q*q+3"],
    coefficients=["p+1","p*2+1","7"];
  const source="fn unrelated(q:int)->int = q*5;\n"+names.map((name,i)=>
    "fn "+name+"(q:int,p:int)->int = "+bodies[i]+";").join("\n");
  const program=graph(source),task=names.map((name,i)=>name+"=(before.result+("+coefficients[i]+"))*("+coefficients[i]+")");
  const request={expectedRevision:0,goals:task,maxSites:3,maxCandidates:1,maxTopologySteps:1,maxIterations:1,limit:10};
  const cold=await session(program,peer,s=>s.repair({...request,reuseResearch:false}));
  assert.notEqual(cold.status,"solution");
  const counts=()=>["program","experiment","evidence"].map(kind=>peer.find({kind,limit:0}).total);
  const beforeReuse=counts();
  await session(program,peer,async s=>{
    const found=await s.repair(request);
    assert.equal(found.status,"solution",JSON.stringify(found));
    assert.equal(found.candidatesTried,1);assert.equal(found.knowledgeReuse.selected.match,"parametric");
    assert.equal(found.knowledgeReuse.selected.parametric.length,3);
    assert.equal(new Set(found.knowledgeReuse.selected.parametric.map(p=>p.identity)).size,1);
    assert.equal(new Set(found.knowledgeReuse.selected.parametric.map(p=>p.binding)).size,3);
    assert.equal(found.knowledgeReuse.selected.sources[0].experiment,saved.experiment);
    assert.equal(found.preview.taskGoals.status,"proven");
    const after=(await s.export({expectedRevision:0,id:found.preview.id,format:"ir"})).program;
    // Deliberately use an independent verifier with no shared proof cache.
    const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
    try{
      const definitions=compileNativeTask(program,task).goals;
      assert.equal((await verifier.verifyGoals(program,after,definitions)).status,"proven");
      for(const goal of definitions){
        const selector={kind:"goal",goal};
        const cert=await verifier.relationCertificate(program,after,selector);
        assert.equal(cert.status,"available");
        assert.equal(verifyNativeRelationCertificate(program,after,selector,cert.certificate).status,"verified");
      }
    }finally{await verifier.close();}
    for(const [i,expected] of [[0,30n],[1,90n],[2,133n]])
      assert.equal(runNativeProgram(after,names[i],{q:3,p:2}),expected);
    assert.equal(runNativeProgram(after,"unrelated",{q:3}),15n);
    assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
  });
  assert.deepEqual(counts(),beforeReuse);
});

test("parametric reuse remains a candidate and cannot bypass the receiving contract or caller behavior",async t=>{
  const store=openEvolutionStore(path.join(fixture(t),"research"));
  const saved=await store.contribute({proposal:proposal("Parametric increase"),
    baseline:wire("fn f(x:int)->int = x;"),candidate:wire("fn f(x:int)->int = x+3;"),goals:["f=before.result+3"]});
  assert.equal(saved.status,"positive");
  for(const source of [
    "fn g(q:int)->int ensures result==q = q;",
    "fn g(q:int)->int = q; fn caller(q:int)->int = g(q);"
  ]){
    const program=graph(source);
    await session(program,store,async s=>{
      const found=await s.repair({expectedRevision:0,goals:["g=before.result+7"],maxCandidates:1,maxIterations:1,limit:10});
      assert.notEqual(found.status,"solution");
      assert.equal(found.attempts[0].kind,"research-reuse");
      assert.equal(found.attempts[0].match,"parametric");
      assert.equal(found.knowledgeReuse.selected,undefined);
      assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
    });
  }
});

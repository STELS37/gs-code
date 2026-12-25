import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative,validateNativeProgram,runNativeProgram} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore,bundleSchema,readEvolutionCatalog} from "../src/evolution.mjs";
import {createEvolutionPeerServer} from "../src/evolution-exchange.mjs";
import {nativeComponentIndex,exportNativeComponent} from "../src/native-components.mjs";
import {componentRecipeSchema,verifyComponentRecipe,acceptedComponentAlternatives} from "../src/evolution-component.mjs";
import {compileNativeTask,createNativeVerifier,verifyNativeRelationCertificate} from "../src/native-proof.mjs";
import {hashObject} from "../src/snapshot.mjs";

const graph=source=>compileNative(source,{schema:nativeGraphSchema});
const records=store=>store.find({kind:"learned",limit:100}).items;
const source=(step="step",entry="solve",increment=2)=>"fn "+step+"(a:int,i:int)->int ensures result==a+"+increment+"=a+"+increment+"; fn "+entry+
  "(n:int)->int requires n>=0 ensures result=="+increment+"*n=iterate("+step+",n,0);";
const fixture=t=>{
  const root=mkdtempSync(path.join(tmpdir(),"gs-learned-component-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));return root;
};
async function learn(store,{name="f",input="n",step="step",entry="solve",coefficient=2}={}){
  const program=graph("fn "+name+"("+input+":int)->int requires "+input+">=0 ensures result>=0=0;");
  const session=await createNativeEditSession({program,research:store,solver:"native",proofSpace:false});
  try{
    const target={function:name,section:"body",path:[]},node=await session.inspect({expectedRevision:0,target});
    const preview=await session.preview({expectedRevision:0,intendedChanges:[name],goals:[name+"="+coefficient+"*"+input],
      operations:[{kind:"link-component",target,expectedNode:node.nodeHash,component:source(step,entry,coefficient),entry,
        arguments:[{op:"var",name:input}]}]});
    assert.equal(preview.status,"proven",JSON.stringify(preview));
    assert.equal(preview.taskGoals.status,"proven",JSON.stringify(preview.taskGoals));
    const result=await session.accept({expectedRevision:0,id:preview.id});
    assert.ok(["recorded","reused"].includes(result.learnedKnowledge?.status),JSON.stringify(result));
    return result.learnedKnowledge;
  }finally{await session.close();}
}
function noSourceRecords(store){
  for(const kind of ["program","experiment","evidence"])assert.equal(store.find({kind,limit:0}).total,0);
}
async function serve(t,dir){
  const server=createEvolutionPeerServer(dir);
  await new Promise((resolve,reject)=>{
    server.once("error",reject);server.listen(0,"127.0.0.1",resolve);
  });
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  return "http://127.0.0.1:"+server.address().port;
}
test("accepted counted algorithms deduplicate across projects and preserve independent declaration proof domains",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"a"));
  const learned=await learn(a);
  assert.equal(learned.inserted,1);assert.equal(learned.checks,1);
  const key=learned.records[0],record=a.get(key),recipe=record.body;
  assert.equal(recipe.schema,componentRecipeSchema);assert.equal(recipe.component.functions,2);
  assert.equal(await verifyComponentRecipe(recipe),true);
  assert.ok(!JSON.stringify(recipe).includes('"name":"step"'));
  assert.ok(!JSON.stringify(recipe).includes('"name":"solve"'));
  const second=await learn(a,{name:"invoice",input:"quantity",step:"add_other",entry:"other_loop"});
  assert.equal(second.status,"reused");assert.equal(second.checks,0);assert.deepEqual(second.records,[key]);
  assert.equal(records(a).length,1);noSourceRecords(a);
  const p=validateNativeProgram(recipe.component.program);
  assert.equal(runNativeProgram(p,recipe.component.entry,{gs_arg_0:1000000000000n}),2000000000000n);
  assert.throws(()=>runNativeProgram(p,recipe.component.entry,{gs_arg_0:-1n}),/precondition/);
  const reopened=openEvolutionStore(path.join(root,"a"));
  assert.deepEqual(reopened.get(key),record);
});

test("a fresh MCP receiver automatically imports one algorithm and links its dependencies once for two goals",async t=>{
  const root=fixture(t),author=openEvolutionStore(path.join(root,"author")),catalog=path.join(root,"catalog"),
    receiver=path.join(root,"receiver"),file=path.join(root,"receiving.gs");
  const learned=await learn(author),key=learned.records[0];
  assert.equal(author.publishKnowledge({directory:catalog}).inserted,1);
  const published=readEvolutionCatalog(catalog).records;
  assert.deepEqual(published.map(r=>r.id),[key]);
  const url=await serve(t,catalog);
  const code="fn local_step(s:int,j:int)->int ensures result==s+2=s+2; "+
    "fn invoice(q:int)->int requires q>=0 ensures result>=0=q*q+1; "+
    "fn credit(k:int)->int requires k>=0 ensures result>=0=5; "+
    "fn unchanged(v:int)->int ensures result==v+3=v+3;";
  const baseline=graph(code);writeFileSync(file,code);
  const client=new Client({name:"component-receiver",version:"1"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[
    fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,"--evolution-store",receiver],
    env:{...process.env,GS_CODE_EVOLUTION_PEERS:"[]",GS_CODE_EVOLUTION_KNOWLEDGE_PEERS:JSON.stringify([url]),GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG:""}}));
  let candidate;
  try{
    const call=async(name,args={})=>{
      const r=await client.callTool({name,arguments:args});assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
    };
    const goals=["invoice=2*q","credit=2*k"];
    const result=await call("gs_native_repair",{expectedRevision:0,goals,maxSites:2,maxCandidates:1,maxIterations:1,maxTopologySteps:1});
    assert.equal(result.status,"solution",JSON.stringify(result));
    assert.equal(result.candidatesTried,1);assert.equal(result.knowledgeReuse.selected.match,"algorithm");
    assert.deepEqual(result.knowledgeReuse.selected.learnedSources.map(r=>r.record),[key]);
    assert.equal(result.knowledgeReuse.selected.algorithms.length,2);
    assert.equal(result.preview.taskGoals.status,"proven");assert.equal(result.preview.status,"proven");
    assert.equal(result.preview.behaviorImpact.added,1);assert.equal(result.preview.behaviorImpact.unexpectedChanges,0);
    candidate=validateNativeProgram((await call("gs_native_export",{expectedRevision:0,id:result.preview.id,format:"graph"})).program);
    assert.equal(candidate.functions.length,baseline.functions.length+1);
    const one=candidate.functions.find(f=>f.name==="invoice"),two=candidate.functions.find(f=>f.name==="credit");
    assert.equal(one.body.callee,two.body.callee);
    const component=candidate.functions.find(f=>f.name===one.body.callee);
    assert.equal(component.body.op,"iterate");assert.equal(component.body.callee,"local_step");
    assert.equal(runNativeProgram(candidate,"invoice",{q:17n}),34n);
    assert.equal(runNativeProgram(candidate,"credit",{k:21n}),42n);
    assert.equal(runNativeProgram(candidate,"unchanged",{v:21n}),24n);
    const accepted=await call("gs_native_accept",{expectedRevision:0,id:result.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"reused",JSON.stringify(accepted));
    assert.equal(accepted.learnedKnowledge.checks,0);assert.deepEqual(accepted.learnedKnowledge.records,[key]);
    assert.equal((await call("gs_native_run",{expectedRevision:1,function:"invoice",arguments:{q:99}})).value,"198");
    const verifier=await createNativeVerifier({solver:"native",proofSpace:false});
    try{
      const report=await verifier.verifyGoals(baseline,candidate,goals);
      assert.equal(report.status,"proven");
      for(const goal of compileNativeTask(baseline,goals).goals){
        const selector={kind:"goal",goal},cert=await verifier.relationCertificate(baseline,candidate,selector);
        assert.equal(cert.status,"available");
        assert.equal(verifyNativeRelationCertificate(baseline,candidate,selector,cert.certificate).status,"verified");
      }
    }finally{await verifier.close();}
  }finally{await client.close();}
  const reopened=openEvolutionStore(receiver);
  assert.equal(records(reopened).length,1);assert.deepEqual(reopened.get(key),published[0]);noSourceRecords(reopened);
  const stable=await reopened.sync({peer:url,scope:"knowledge"});
  assert.equal(stable.recordsReceived,0);assert.equal(stable.knowledgeChecked,0);
});
function forged(record,change){
  const r=structuredClone(record);change(r.body);
  r.body.identity=hashObject([componentRecipeSchema,r.body.signature,r.body.pattern,r.body.component.identity]);
  const {id:old,...base}=r;return {...base,id:hashObject(base)};
}
test("a rehashed canonical implementation with a false specification cannot enter the receiving journal",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"a")),b=openEvolutionStore(path.join(root,"b"));
  const learned=await learn(a),record=a.get(learned.records[0]);
  const wrong=forged(record,r=>{r.component=exportNativeComponent(graph(source("new_step","new_loop",3)),"new_loop");});
  assert.equal(await verifyComponentRecipe(wrong.body),false);
  await assert.rejects(b.importBundle({schema:bundleSchema,records:[record,wrong]}),/learned transformation did not reproduce/);
  assert.equal(records(b).length,0);
  const malformed=forged(record,r=>{r.component.functions++;});
  await assert.rejects(b.importBundle({schema:bundleSchema,records:[malformed]}),/learned transformation did not reproduce/);
  const valid=await b.importBundle(a.exportBundle(record.id));
  assert.equal(valid.knowledgeChecked,1);assert.equal(valid.inserted,1);
  assert.equal((await b.importBundle(a.exportBundle(record.id))).inserted,0);
});
test("receiver still proves its own domain, contracts and unaffected callers before applying a component",async t=>{
  const store=openEvolutionStore(path.join(fixture(t),"a")),learned=await learn(store);
  for(const code of [
    "fn f(n:int)->int ensures result>=0=0;",
    "fn f(n:int)->int requires n>=0 ensures result==0=0;",
    "fn f(n:int)->int requires n>=0 ensures result>=0=0; fn caller(n:int)->int requires n>=0 ensures result>=0=f(n);"
  ]){
    const p=graph(code),s=await createNativeEditSession({program:p,research:store,solver:"native",proofSpace:false});
    try{
      const r=await s.repair({expectedRevision:0,goals:["f=2*n"],maxCandidates:1,maxSites:1,maxIterations:1});
      assert.notEqual(r.status,"solution",JSON.stringify(r));
      assert.equal(r.attempts[0].match,"algorithm");
      assert.deepEqual(r.attempts[0].learnedSources,learned.records);
      assert.equal(r.knowledgeReuse.selected,undefined);
      assert.equal((await s.status({limit:0})).semanticHash,p.semanticHash);
    }finally{await s.close();}
  }
});

test("different portable declaration components compose inside multiple goals and link shared dependencies only once",async t=>{
  const root=fixture(t),a=openEvolutionStore(path.join(root,"author-a")),b=openEvolutionStore(path.join(root,"author-b")),
    receiver=openEvolutionStore(path.join(root,"receiver")),catalog=path.join(root,"catalog");
  const [two]=(await learn(a,{coefficient:2})).records,[three]=(await learn(b,{coefficient:3})).records;
  a.publishKnowledge({directory:catalog});b.publishKnowledge({directory:catalog});
  assert.equal((await receiver.sync({peer:catalog,scope:"knowledge"})).knowledgeChecked,2);
  noSourceRecords(receiver);
  const program=graph("fn local_step(s:int,j:int)->int ensures result==s+2=s+2; "+
    "fn invoice(q:int,extra:int)->int requires q>=0 ensures result>=0=0; "+
    "fn credit(k:int,other:int)->int requires k>=0 ensures result>=0=0; "+
    "fn untouched(v:int)->int=v+9;");
  const goals=["invoice=2*(q+1)+3*q","credit=2*(k+1)+3*k"],
    request={expectedRevision:0,goals,maxCandidates:1,maxSites:2,maxIterations:5,maxTopologySteps:6000};
  const s=await createNativeEditSession({program,research:receiver,solver:"native",proofSpace:false});
  let composed;
  try{
    const result=await s.repair(request);
    assert.equal(result.status,"solution",JSON.stringify(result));
    assert.equal(result.knowledgeReuse.selected.match,"chained");
    const selected=result.knowledgeReuse.selected;
    assert.deepEqual(selected.learnedSources.map(r=>r.record).sort(),[two,three].sort());
    assert.equal(selected.chains.length,2);assert.equal(selected.chainRecipesDerived,1);
    assert.ok(selected.chains.every(c=>c.length===2));
    assert.equal(result.preview.behaviorImpact.added,3);
    assert.equal(result.operations.filter(op=>op.kind==="declare-function").length,3);
    const candidate=validateNativeProgram((await s.export({expectedRevision:0,id:result.preview.id,format:"graph"})).program);
    assert.equal(candidate.functions.length,program.functions.length+3);
    const one=candidate.functions.find(f=>f.name==="invoice"),second=candidate.functions.find(f=>f.name==="credit");
    assert.deepEqual(one.body.args.map(a=>a.callee),second.body.args.map(a=>a.callee));
    const closures=one.body.args.map(a=>candidate.functions.find(f=>f.name===a.callee));
    assert.equal(closures.filter(f=>f.body.callee==="local_step").length,1);
    assert.equal(runNativeProgram(candidate,"invoice",{q:17n,extra:99n}),87n);
    assert.equal(runNativeProgram(candidate,"credit",{k:21n,other:0n}),107n);
    assert.equal(runNativeProgram(candidate,"untouched",{v:5n}),14n);
    assert.equal(records(receiver).length,2);
    const accepted=await s.accept({expectedRevision:0,id:result.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"recorded",JSON.stringify(accepted.learnedKnowledge));
    assert.equal(accepted.learnedKnowledge.inserted,1);
    [composed]=accepted.learnedKnowledge.records;
    assert.equal(receiver.get(composed).body.schema,componentRecipeSchema);
    t.diagnostic(JSON.stringify({sourceComponents:2,goalFunctions:2,linkedDeclarations:3,
      preexistingSharedDeclarations:1,naiveDeclarations:8,derivedRecipes:selected.chainRecipesDerived,
      checkedCandidates:result.candidatesTried,learnedComponents:records(receiver).length}));
  }finally{await s.close();}
  const next=openEvolutionStore(path.join(root,"next"));
  assert.equal((await next.importBundle(receiver.exportBundle(composed))).knowledgeChecked,1);
  const fresh=graph("fn f(n:int,other:int)->int requires n>=0 ensures result>=0=0;");
  const reopened=await createNativeEditSession({program:fresh,research:next,solver:"native",proofSpace:false});
  try{
    const r=await reopened.repair({expectedRevision:0,goals:["f=2*(n+1)+3*n"],maxCandidates:1,maxSites:1,maxIterations:1,maxTopologySteps:1});
    assert.equal(r.status,"solution",JSON.stringify(r));
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(x=>x.record),[composed]);
    assert.equal(r.knowledgeReuse.selected.match,"algorithm");
  }finally{await reopened.close();}
  noSourceRecords(receiver);noSourceRecords(next);
});

test("a nested component remains partial on the receiving domain and cannot hide failed preconditions",async t=>{
  const root=fixture(t),store=openEvolutionStore(path.join(root,"store"));
  const [id]=(await learn(store)).records;
  const p=graph("fn f(n:int)->int=0;"),s=await createNativeEditSession({program:p,research:store,solver:"native",proofSpace:false});
  try{
    const r=await s.repair({expectedRevision:0,goals:["f=2*n+1"],maxCandidates:1,maxSites:1,maxIterations:3,maxTopologySteps:1000});
    assert.notEqual(r.status,"solution",JSON.stringify(r));
    assert.deepEqual(r.attempts[0].learnedSources,[id]);
    assert.equal(r.attempts[0].match,"chained");
    assert.equal((await s.status({limit:0})).revision,0);
    assert.equal(records(store).length,1);
  }finally{await s.close();}
});

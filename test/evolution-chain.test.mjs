import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {compileNative} from "../src/native-language.mjs";
import {compileNativeTask} from "../src/native-proof.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {nativeExpressionObjectHash,nativeExpressionGraphStats,encodeNativeExpressionGraph,
  shareEncodedNativeExpressionGraph} from "../src/native-expression-graph.mjs";
import {relativeGoalTransitions,matchTransition,factorTransitions,transitionDepth} from "../src/evolution-chain.mjs";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";

const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const wire=s=>exportNativeProgramGraph(graph(s));
const proposal=problem=>({area:"agent",problem,hypothesis:"Compose independently established relative body transformations."});
function workspace(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-chain-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
async function learn(store,before,after,goal,problem){
  const r=await store.contribute({proposal:proposal(problem),baseline:wire(before),candidate:wire(after),goals:[goal]});
  assert.equal(r.status,"positive");return r;
}
async function session(program,research,fn){
  const s=await createNativeEditSession({program,research,solver:"native",proofSpace:false});
  try{return await fn(s);}finally{await s.close();}
}
const transition=(source,goal)=>{
  const p=graph(source),fn=p.functions[0],goals=compileNativeTask(p,[goal]).goals;
  return shareEncodedNativeExpressionGraph(relativeGoalTransitions(goals,fn)[0].graph)[0];
};
const orderedSources=selected=>selected.sources.flatMap(s=>s.roles.map(r=>({
  experiment:s.experiment,step:r.step,function:r.function
}))).sort((a,b)=>a.step-b.step);

test("typed structural factorization binds repeated holes to the same graph and preserves parameter positions",()=>{
  const pattern=transition("fn f(x:int,y:int)->int=x;","f = before.result*before.result+y");
  const target=transition("fn g(a:int,b:int)->int=a;","g = (before.result+a)*(before.result+a)+b");
  const prefix=matchTransition(pattern,target);
  const expected=transition("fn g(a:int,b:int)->int=a;","g = before.result+a");
  assert.equal(nativeExpressionObjectHash(prefix),nativeExpressionObjectHash(expected));
  assert.equal(transitionDepth(target),3);
  const wrong=transition("fn g(a:int,b:int)->int=a;","g = (before.result+a)*(before.result+b)+b");
  assert.equal(matchTransition(pattern,wrong),undefined);
  const swapped=transition("fn g(a:int,b:int)->int=a;","g = (before.result+a)*(before.result+a)+a");
  assert.equal(matchTransition(pattern,swapped),undefined);
});

test("factorization walks a compact shared graph, enumerates shortest alternatives and respects work and iteration budgets",()=>{
  const base={op:"var",type:"int",name:"$base"},pattern={op:"add",type:"int",args:[base,base]};
  let root=base;for(let i=0;i<40;i++)root={op:"add",type:"int",args:[root,root]};
  const graph=encodeNativeExpressionGraph([root]);
  assert.equal(nativeExpressionGraphStats(graph).nodes,41);
  let work=0;
  const rules=key=>key==="add:int:2"?[{pattern,tag:"double"}]:[];
  const full=[...factorTransitions(root,rules,{step:()=>++work<=1000,maxIterations:40})];
  assert.equal(full.length,1);assert.equal(full[0].length,40);
  assert.ok(work<500,JSON.stringify({work}));
  assert.deepEqual([...factorTransitions(root,rules,{maxIterations:39})],[]);
  let steps=0;
  assert.deepEqual([...factorTransitions(root,rules,{step:()=>++steps<=10,maxIterations:40})],[]);
  assert.ok(steps<=11);
});

test("independent experiments compose a factored arithmetic implementation inside a renamed function",async t=>{
  const dir=workspace(t),catalog=path.join(dir,"catalog"),peer=openEvolutionStore(path.join(dir,"peer"));
  const authorA=openEvolutionStore(path.join(dir,"authorA")),authorB=openEvolutionStore(path.join(dir,"authorB"));
  const a=await learn(authorA,"fn f(x:int)->int requires x>=0 ensures result>=0 = x+1;",
    "fn f(x:int)->int requires x>=0 ensures result>=0 = ((x+1)+1)*((x+1)+1);",
    "f = before.result*before.result+2*before.result+1","Learn square of shifted result");
  const b=await learn(authorB,"fn f(x:int)->int requires x>=0 ensures result>=0 = x+2;",
    "fn f(x:int)->int requires x>=0 ensures result>=0 = (x+2)+3;",
    "f = before.result+3","Learn independent increment");
  writeEvolutionCatalog(catalog,authorA.exportBundle(a.proposal));writeEvolutionCatalog(catalog,authorB.exportBundle(b.proposal));
  const imported=await peer.sync({peer:catalog});
  assert.equal(imported.receiptsCompared,2);assert.equal(imported.divergentReceipts,0);
  assert.equal(peer.find({kind:"experiment",limit:0}).total,2);
  const source="fn target(q:int)->int requires q>=0 ensures result>=0 = q*7;";
  const program=graph(source),expected=graph(source.replace("q*7;","((q*7)+1)*((q*7)+1)+3;"));
  const goals=["target = (before.result*before.result+2*before.result+1)+3"];
  const request={expectedRevision:0,goals,maxCandidates:1,maxSites:1,maxTopologySteps:400,limit:10};
  const revision=peer.find({limit:0}).revision;
  const counts=()=>["program","experiment","evidence"].map(kind=>peer.find({kind,limit:0}).total);
  const initialCounts=counts();let learned;
  await session(program,peer,async s=>{
    const r=await s.repair(request);
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.selected.match,"chained");
    assert.equal(r.candidatesTried,1);assert.equal(r.knowledgeReuse.selected.chains[0].length,2);
    assert.deepEqual(orderedSources(r.knowledgeReuse.selected).map(s=>s.experiment),[a.experiment,b.experiment]);
    assert.equal(r.preview.semanticHash,expected.semanticHash);
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
    assert.equal(peer.find({limit:0}).revision,revision);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.learnedKnowledge.status,"recorded");
    assert.equal(accepted.learnedKnowledge.inserted,1);
    learned=accepted.learnedKnowledge.records[0];
    assert.equal((await s.run({expectedRevision:1,function:"target",arguments:{q:"10"}})).value,"5044");
  });
  assert.equal(peer.find({limit:0}).revision,revision+1);
  assert.deepEqual(counts(),initialCounts);
  assert.equal(peer.find({kind:"learned",limit:0}).total,1);
  const localFile=path.join(dir,"target.gs");writeFileSync(localFile,source);
  const client=new Client({name:"chain-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[
      fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",localFile,
      "--evolution-store",path.join(dir,"peer")]}));
    const result=await client.callTool({name:"gs_native_repair",arguments:{...request,brief:true}});
    assert.notEqual(result.isError,true,JSON.stringify(result));
    const r=result.structuredContent;
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.selected.match,"parametric");
    assert.equal(r.preview.taskGoals.status,"proven");assert.equal(r.operations,undefined);assert.equal(r.operation,undefined);
    assert.deepEqual(r.knowledgeReuse.selected.learnedSources.map(s=>s.record),[learned]);
    assert.equal(r.candidatesTried,1);
  }finally{await client.close();}
  const saved=await peer.contribute({proposal:proposal("New chain experiment"),baseline:exportNativeProgramGraph(program),
    candidate:exportNativeProgramGraph(expected),goals});
  assert.equal(saved.status,"positive");
  await session(program,peer,async s=>{
    const r=await s.repair(request);
    assert.equal(r.knowledgeReuse.selected.match,"exact-task");
    assert.equal(r.knowledgeReuse.selected.experiment,saved.experiment);
  });
});

test("repeat a single learned step and combine it with a direct edit in a different function",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"store"));
  const a=await learn(store,"fn f(x:int)->int ensures result>=x=x+1;",
    "fn f(x:int)->int ensures result>=x=(x+1)+3;","f = before.result+3","Relative increment");
  const b=await learn(store,"fn f(x:int)->int ensures result>=x=x+1;",
    "fn f(x:int)->int ensures result>=x=(x+1)+5;","f = before.result+5","Direct increment");
  const local=graph("fn invoice(q:int)->int ensures result>=q=q+20; fn fee(q:int)->int ensures result>=q=q+10;");
  const goals=["fee = before.result+5","invoice = (before.result+3)+3"];
  await session(local,store,async s=>{
    const r=await s.repair({expectedRevision:0,goals,maxCandidates:1,maxSites:2,maxTopologySteps:400,limit:10});
    assert.equal(r.status,"solution");
    const selected=r.knowledgeReuse.selected;
    assert.equal(selected.match,"chained");assert.equal(selected.chains[0].function,"invoice");
    assert.equal(selected.sources.length,2);
    assert.deepEqual(selected.sources.find(s=>s.experiment===a.experiment).roles.map(r=>r.step),[0,1]);
    assert.equal(selected.sources.find(s=>s.experiment===b.experiment).roles[0].function,"fee");
    assert.equal(r.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"invoice",arguments:{q:"10"}})).value,"36");
    assert.equal((await s.run({expectedRevision:1,function:"fee",arguments:{q:"10"}})).value,"25");
  });
});

test("source-specific proof cannot authorize an invalid chain or its collateral effects",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"store"));
  // On the original zero body, B+3 and 2*B+3 agree. The extracted
  // implementation does not establish the same relation for arbitrary B.
  const bad=await learn(store,"fn f(x:int)->int ensures result>=0=0;",
    "fn f(x:int)->int ensures result>=0=0+3;","f = before.result*2+3","Contingent source");
  await learn(store,"fn f(x:int)->int ensures result>=x=x+1;",
    "fn f(x:int)->int ensures result>=x=(x+1)+5;","f = before.result+5","Increment");
  const source="fn total(q:int)->int requires q>=0 ensures result>=0=q+10;";
  const program=graph(source),goals=["total = (before.result*2+3)+5"];
  const request={expectedRevision:0,goals,maxCandidates:1,maxSites:1,maxTopologySteps:400,limit:10};
  await session(program,store,async s=>{
    const r=await s.repair(request);
    assert.notEqual(r.status,"solution");
    assert.equal(r.attempts[0].match,"chained");
    assert.ok(r.attempts[0].sources.includes(bad.experiment));
    assert.equal(r.attempts[0].status,"sample-rejected");
    assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
  });
  await learn(store,"fn f(x:int)->int requires x>=0 ensures result>=0=x+1;",
    "fn f(x:int)->int requires x>=0 ensures result>=0=(x+1)*2+3;",
    "f = before.result*2+3","Independent valid alternative");
  await session(program,store,async s=>{
    const r=await s.repair({...request,maxCandidates:3,maxReuseCandidates:2});
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.selected.match,"chained");
    assert.equal(r.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"total",arguments:{q:"10"}})).value,"48");
  });
  for(const local of [
    "fn total(q:int)->int requires q>=0 ensures result==q+10=q+10;",
    source+" fn caller(q:int)->int requires q>=0 ensures result>=0=total(q);"
  ])await session(graph(local),store,async s=>{
    const r=await s.repair({...request,maxCandidates:3,maxReuseCandidates:2});
    assert.notEqual(r.status,"solution");assert.ok(r.attempts.some(a=>a.match==="chained"));
    assert.equal(r.knowledgeReuse.selected,undefined);
  });
});

test("chain discovery disabled by iteration budget does not publish or prevent ordinary synthesis",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"store"));
  await learn(store,"fn f(x:int)->int ensures result>=x=x+1;",
    "fn f(x:int)->int ensures result>=x=(x+1)+3;","f = before.result+3","Increment");
  const program=graph("fn target(q:int)->int ensures result>=q=q+10;");
  await session(program,store,async s=>{
    const r=await s.repair({expectedRevision:0,goals:["target = (before.result+3)+3"],
      maxCandidates:128,maxSites:1,maxIterations:1,maxTopologySteps:1000,limit:10});
    assert.equal(r.status,"solution");
    assert.equal(r.knowledgeReuse?.selected,undefined);
    assert.equal(r.preview.taskGoals.status,"proven");
  });
});

test("integer-affine factorization derives a new relation even when the goal has no structural chain",async t=>{
  const dir=workspace(t),store=openEvolutionStore(path.join(dir,"store"));
  const add=await learn(store,"fn f(x:int,y:int)->int requires x>=0 && y>=0 ensures result>=0=x+1;",
    "fn f(x:int,y:int)->int requires x>=0 && y>=0 ensures result>=0=(x+1)+y;",
    "f = before.result+y","Learn positional increment");
  const double=await learn(store,"fn f(x:int,y:int)->int requires x>=0 && y>=0 ensures result>=0=x+2;",
    "fn f(x:int,y:int)->int requires x>=0 && y>=0 ensures result>=0=(x+2)+(x+2);",
    "f = 2*before.result","Learn equivalent doubling");
  const source="fn total(q:int,fee:int)->int requires q>=0 && fee>=0 ensures result>=0=q+10;";
  const program=graph(source),expected=graph(source.replace("q+10;","((q+10)+fee)+((q+10)+fee);"));
  const goals=["total = 2*before.result+2*fee"];
  const request={expectedRevision:0,goals,maxSites:1,maxCandidates:1,maxTopologySteps:5000,limit:10};
  await session(program,store,async s=>{
    const r=await s.repair(request);
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.selected.match,"chained");
    assert.equal(r.knowledgeReuse.selected.chains[0].method,"integer-affine");
    assert.equal(r.knowledgeReuse.selected.chains[0].length,2);
    assert.deepEqual(orderedSources(r.knowledgeReuse.selected).map(s=>s.experiment),[add.experiment,double.experiment]);
    assert.equal(r.preview.semanticHash,expected.semanticHash);
    assert.equal(r.preview.status,"proven");assert.equal(r.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"total",arguments:{q:"10",fee:"4"}})).value,"48");
  });
  // The scale of the goal is divisible by the final rule, but the
  // polynomial offset is not. No approximate integer division is valid.
  await session(program,store,async s=>{
    const r=await s.repair({...request,goals:["total = fee+2*before.result"]});
    // This can be achieved by doubling then adding fee, but not by the
    // reversed sequence. The actual local proof distinguishes order.
    assert.equal(r.status,"solution");
    assert.equal(r.knowledgeReuse.selected.chains[0].method,"integer-affine");
    assert.deepEqual(orderedSources(r.knowledgeReuse.selected).map(s=>s.experiment),[double.experiment,add.experiment]);
    assert.equal(r.preview.taskGoals.status,"proven");
  });
});

test("algebraic rules are normalized on abstract base and parameters, not on a contingent source body",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"store"));
  const contingent=await learn(store,"fn f(x:int)->int ensures result>=0=0;",
    "fn f(x:int)->int ensures result>=0=0+3;","f = 2*before.result+3","Contingent affine relation");
  const local=graph("fn target(q:int)->int requires q>=0 ensures result>=0=q+10;");
  await session(local,store,async s=>{
    const r=await s.repair({expectedRevision:0,goals:["target = 4*before.result+9"],
      maxSites:1,maxCandidates:1,maxTopologySteps:5000,limit:10});
    assert.ok(!r.attempts.some(a=>a.sources?.includes(contingent.experiment)));
    assert.equal(r.knowledgeReuse?.selected,undefined);
  });
  const proved=await learn(store,"fn f(x:int)->int requires x>=0 ensures result>=0=x+1;",
    "fn f(x:int)->int requires x>=0 ensures result>=0=2*(x+1)+3;",
    "f = 2*before.result+3","Universal affine relation");
  await session(local,store,async s=>{
    const r=await s.repair({expectedRevision:0,goals:["target = 4*before.result+9"],
      maxSites:1,maxCandidates:1,maxTopologySteps:5000,limit:10});
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.selected.chains[0].method,"integer-affine");
    assert.deepEqual(r.knowledgeReuse.selected.sources.map(s=>s.experiment),[proved.experiment]);
    assert.deepEqual(r.knowledgeReuse.selected.sources[0].roles.map(r=>r.step),[0,1]);
    assert.equal(r.preview.taskGoals.status,"proven");
  });
});

test("algebraically equal target relations share one derived recipe across different function names and syntax",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"store"));
  await learn(store,"fn f(x:int)->int requires x>=0 ensures result>=0=x+1;",
    "fn f(x:int)->int requires x>=0 ensures result>=0=(x+1)+3;","f = before.result+3","Increment");
  await learn(store,"fn f(x:int)->int requires x>=0 ensures result>=0=x+2;",
    "fn f(x:int)->int requires x>=0 ensures result>=0=(x+2)+(x+2);","f = 2*before.result","Doubling");
  const program=graph("fn f(q:int)->int requires q>=0 ensures result>=0=q+10; "+
    "fn g(p:int)->int requires p>=0 ensures result>=0=p*p+1;");
  await session(program,store,async s=>{
    const r=await s.repair({expectedRevision:0,goals:["f = 2*before.result+6","g = 6+before.result+before.result"],
      maxSites:2,maxCandidates:1,maxTopologySteps:5000,limit:10});
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.selected.match,"chained");
    const selected=r.knowledgeReuse.selected;
    assert.equal(selected.chainRecipesDerived,1);
    assert.equal(selected.chains.length,2);
    assert.ok(selected.chains.every(c=>c.method==="integer-affine"));
    assert.equal(selected.chains[0].transformation,selected.chains[1].transformation);
    assert.equal(r.preview.taskGoals.status,"proven");assert.equal(r.preview.status,"proven");
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{q:"10"}})).value,"46");
    assert.equal((await s.run({expectedRevision:1,function:"g",arguments:{p:"10"}})).value,"208");
  });
});

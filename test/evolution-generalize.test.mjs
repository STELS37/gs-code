import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {tmpdir} from "node:os";
import path from "node:path";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";
import {compileNative} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";

const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const wire=s=>exportNativeProgramGraph(graph(s));
const proposal=problem=>({area:"agent",problem,hypothesis:"A typed body recipe can be instantiated and independently checked in another program."});
function workspace(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-generalized-reuse-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
async function contribute(store,before,after,goals,problem){
  const result=await store.contribute({proposal:proposal(problem),baseline:wire(before),candidate:wire(after),goals});
  assert.equal(result.status,"positive");return result;
}
async function withSession(program,research,run){
  const s=await createNativeEditSession({program,research,solver:"native",proofSpace:false});
  try{return await run(s);}finally{await s.close();}
}
test("an imported joint relative repair works across renamed functions and different baseline computations",async t=>{
  const dir=workspace(t),author=openEvolutionStore(path.join(dir,"author")),peer=openEvolutionStore(path.join(dir,"peer"));
  const names=["f","g","h"],deltas=[3,5,7],source=names.map((n,i)=>
    "fn "+n+"(x:int)->int ensures result >= x = x+"+(i+1)+";").join("\n");
  const candidate=names.map((n,i)=>"fn "+n+"(x:int)->int ensures result >= x = (x+"+(i+1)+")+"+deltas[i]+";").join("\n");
  const goals=names.map((n,i)=>n+" = before.result+"+deltas[i]);
  const saved=await contribute(author,source,candidate,goals,"Learn joint relative body repair");
  const catalog=path.join(dir,"catalog");writeEvolutionCatalog(catalog,author.exportBundle(saved.proposal));
  const imported=await peer.sync({peer:catalog});assert.equal(imported.divergentReceipts,0);
  const targetNames=["invoice","fee","capacity"],bodies=["q+10","q+20","q+30"];
  const extra="fn unrelated(q:int)->int ensures result == q*2 = q*2;";
  const target=graph([extra,...targetNames.map((n,i)=>"fn "+n+"(q:int)->int ensures result >= q = "+bodies[i]+";")].join("\n"));
  const expected=graph([extra,...targetNames.map((n,i)=>"fn "+n+"(q:int)->int ensures result >= q = ("+bodies[i]+")+"+deltas[i]+";")].join("\n"));
  const task=targetNames.map((n,i)=>n+" = before.result+"+deltas[i]);
  const options={expectedRevision:0,goals:[task[2],task[0],task[1],task[0]],maxSites:3,maxCandidates:1,maxTopologySteps:1,limit:10};
  await withSession(target,peer,async s=>{
    const result=await s.repair(options);
    assert.equal(result.status,"solution");assert.equal(result.candidatesTried,1);
    assert.equal(result.knowledgeReuse.selected.match,"generalized");
    assert.equal(result.knowledgeReuse.selected.experiment,saved.experiment);
    assert.equal(result.knowledgeReuse.selected.relativeBodies,3);
    assert.equal(result.preview.taskGoals.status,"proven");
    assert.equal(result.preview.status,"proven");
    assert.equal(result.preview.semanticHash,expected.semanticHash);
    assert.equal(result.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal((await s.status({limit:0})).semanticHash,target.semanticHash);
    await s.accept({expectedRevision:0,id:result.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"fee",arguments:{q:"10"}})).value,"35");
    assert.equal((await s.run({expectedRevision:1,function:"unrelated",arguments:{q:"10"}})).value,"20");
  });
});
test("absolute repair templates bind renamed arguments to the original signature positions",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"research"));
  const before="fn f(x:int,y:int)->int requires y>=0 ensures result>=x = x+0;";
  const after="fn f(x:int,y:int)->int requires y>=0 ensures result>=x = x+y;";
  const saved=await contribute(store,before,after,["f = before.result+y"],"Learn argument-relative addition");
  const local=graph("fn total(amount:int,fee:int)->int requires fee>=0 ensures result>=amount = amount+0;");
  await withSession(local,store,async s=>{
    const result=await s.repair({expectedRevision:0,goals:["total = before.result+fee"],maxCandidates:1,maxSites:1,limit:10});
    assert.equal(result.status,"solution");assert.equal(result.knowledgeReuse.selected.match,"generalized");
    assert.equal(result.knowledgeReuse.selected.experiment,saved.experiment);
    assert.equal(result.knowledgeReuse.selected.relativeBodies,0);
    assert.equal(result.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:result.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"total",arguments:{amount:"9",fee:"4"}})).value,"13");
  });
});
test("generalized candidates cannot bypass local contracts or affected-caller verification",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"research"));
  await contribute(store,"fn f(x:int)->int ensures result>=x = x+2;",
    "fn f(x:int)->int ensures result>=x = (x+2)+3;",["f = before.result+3"],"Learn relative increase");
  for(const source of [
    "fn g(q:int)->int ensures result<=q+10 = q+10;",
    "fn g(q:int)->int ensures result>=q = q+10; fn caller(q:int)->int ensures result>=q = g(q);"
  ]){
    const local=graph(source);
    await withSession(local,store,async s=>{
      const result=await s.repair({expectedRevision:0,goals:["g = before.result+3"],maxCandidates:1,maxSites:1,limit:10});
      assert.notEqual(result.status,"solution");
      assert.equal(result.attempts[0].kind,"research-reuse");
      assert.equal(result.attempts[0].match,"generalized");
      assert.equal(result.knowledgeReuse.selected,undefined);
      assert.equal((await s.status({limit:0})).semanticHash,local.semanticHash);
    });
  }
});

test("new conjunction is synthesized from independently imported research fragments, with proved roles left unchanged",async t=>{
  const dir=workspace(t),peer=openEvolutionStore(path.join(dir,"peer")),catalog=path.join(dir,"catalog");
  const deltas=[3,5,7],sourceNames=["a","b","c"],localNames=["invoice","fee","capacity"];
  const receipts=[];
  for(let i=0;i<deltas.length;i++){
    const n=sourceNames[i],base="x+"+(i+1),prefix="fn "+n+"(x:int)->int ensures result>=x = ";
    const author=openEvolutionStore(path.join(dir,"author"+i));
    const saved=await contribute(author,prefix+base+";",prefix+"("+base+")+"+deltas[i]+";",
      [n+" = before.result+"+deltas[i]],"Independent fragment "+i);
    receipts.push(saved);writeEvolutionCatalog(catalog,author.exportBundle(saved.proposal));
  }
  const imported=await peer.sync({peer:catalog});
  assert.equal(imported.divergentReceipts,0);assert.equal(imported.receiptsCompared,3);
  assert.equal(peer.find({kind:"experiment",limit:0}).total,3);
  const bodies=["q*q+1","q+20","q*3+1"];
  const keep="fn keep(q:int)->int ensures result==q*2 = q*2;";
  const source=offset=>[keep,...localNames.map((n,i)=>
    "fn "+n+"(q:int)->int requires q>=0 ensures result>=q = "+(offset?"("+bodies[i]+")+"+deltas[i]:bodies[i])+";")].join("\n");
  const program=graph(source(false)),expected=graph(source(true)),goals=localNames.map((n,i)=>n+" = before.result+"+deltas[i]);
  const options={expectedRevision:0,goals:["keep = before.result",goals[2],goals[0],goals[1],goals[0]],
    maxSites:3,maxCandidates:1,maxTopologySteps:1,limit:10};
  const cold=await withSession(program,peer,s=>s.repair({...options,reuseResearch:false}));
  assert.notEqual(cold.status,"solution");
  const file=path.join(dir,"composed.gs");writeFileSync(file,source(false));
  const client=new Client({name:"generalized-research-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-graph",file,
        "--evolution-store",path.join(dir,"peer")]}));
    const reply=await client.callTool({name:"gs_native_repair",arguments:{...options,brief:true}});
    assert.notEqual(reply.isError,true,JSON.stringify(reply));
    const result=reply.structuredContent;
    assert.equal(result.status,"solution");
    assert.equal(result.knowledgeReuse.selected.match,"composed");
    assert.equal(result.knowledgeReuse.selected.sources.length,3);
    assert.equal(result.preview.taskGoals.status,"proven");
    assert.equal(result.operations,undefined);
  }finally{await client.close();}
  await withSession(program,peer,async s=>{
    const result=await s.repair(options);
    assert.equal(result.status,"solution");assert.equal(result.candidatesTried,1);
    assert.equal(result.knowledgeReuse.selected.match,"composed");
    assert.equal(result.knowledgeReuse.selected.relativeBodies,3);
    assert.deepEqual(result.knowledgeReuse.selected.sources.map(s=>s.experiment).sort(),receipts.map(r=>r.experiment).sort());
    assert.deepEqual(result.operations.map(op=>op.target.function).sort(),[...localNames].sort());
    assert.equal(result.preview.taskGoals.status,"proven");
    assert.equal(result.preview.status,"proven");
    assert.equal(result.preview.semanticHash,expected.semanticHash);
    assert.equal(result.preview.behaviorImpact.unexpectedChanges,0);
    assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
    await s.accept({expectedRevision:0,id:result.preview.id});
    for(const [fn,value] of [["invoice","104"],["fee","35"],["capacity","38"],["keep","20"]])
      assert.equal((await s.run({expectedRevision:1,function:fn,arguments:{q:"10"}})).value,value);
    // A newly synthesized combination is itself an independently verified
    // contribution and does not require the model to reconstruct its code.
    const taskDefinition={proposal:proposal("New composite task"),baseline:exportNativeProgramGraph(program),
      candidate:exportNativeProgramGraph(expected),goals:options.goals};
    const contribution=await peer.contribute(taskDefinition);
    assert.equal(contribution.status,"positive");
    assert.equal(peer.find({kind:"experiment",limit:0}).total,4);
  });
  await withSession(program,peer,async s=>{
    const r=await s.repair(options);
    assert.equal(r.status,"solution");
    assert.equal(r.knowledgeReuse.selected.match,"exact-task");
  });
});

test("ranked compositions try a second learned fragment when the first violates a local contract",async t=>{
  const peer=openEvolutionStore(path.join(workspace(t),"research"));
  const v=name=>({op:"var",name}),lit=value=>({op:"literal",value});
  const goal=name=>({function:name,ensures:[{op:"gte",args:[v("after.result"),
    {op:"add",args:[v("before.result"),lit(1)]}]}]});
  const source="fn f(x:int)->int ensures result>=x = x;";
  const alternatives=[];
  for(const delta of [1,2]){
    const r=await contribute(peer,source,"fn f(x:int)->int ensures result>=x = x+"+delta+";",
      [goal("f")],"Independent inequality alternative "+delta);
    alternatives.push({delta,experiment:r.experiment});
  }
  alternatives.sort((a,b)=>a.experiment.localeCompare(b.experiment));
  await contribute(peer,"fn h(x:int)->int ensures result>=x = x+4;",
    "fn h(x:int)->int ensures result>=x = (x+4)+5;",["h = before.result+5"],"Support role");
  const allowed=alternatives[1].delta,program=graph(
    "fn target(q:int)->int ensures result==q || result==q+"+allowed+" = q; "+
    "fn support(q:int)->int ensures result>=q = q+20;");
  await withSession(program,peer,async s=>{
    const result=await s.repair({expectedRevision:0,goals:[goal("target"),"support = before.result+5"],
      maxCandidates:3,maxReuseCandidates:2,maxSites:2,maxTopologySteps:1,limit:10});
    assert.equal(result.status,"solution");assert.equal(result.candidatesTried,2);
    assert.equal(result.attempts[0].match,"composed");
    assert.equal(result.attempts[0].status,"rejected");
    assert.ok(result.attempts[0].sources.includes(alternatives[0].experiment));
    assert.equal(result.knowledgeReuse.selected.match,"composed");
    assert.ok(result.knowledgeReuse.selected.sources.some(r=>r.experiment===alternatives[1].experiment));
    assert.equal(result.preview.taskGoals.status,"proven");
    assert.equal(result.preview.status,"proven");
    await s.accept({expectedRevision:0,id:result.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"target",arguments:{q:"10"}})).value,String(10+allowed));
  });
});

test("fragments from a proven joint experiment are not trusted when transplanted alone",async t=>{
  const peer=openEvolutionStore(path.join(workspace(t),"research"));
  const baseline="fn f(x:int)->int ensures result>=x = x+1; fn g(x:int)->int ensures result>=x = f(x);";
  const changed="fn f(x:int)->int ensures result>=x = (x+1)+3; fn g(x:int)->int ensures result>=x = (f(x))+5;";
  // The relative g transformation also depends on the source f update.
  // In the receiving program its own +5 fragment cannot establish +8.
  const saved=await contribute(peer,baseline,changed,["f = before.result+3","g = before.result+8"],"Coupled fragments");
  const local=graph("fn g(q:int)->int ensures result>=q = q+10;");
  await withSession(local,peer,async s=>{
    const r=await s.repair({expectedRevision:0,goals:["g = before.result+8"],maxCandidates:1,maxSites:1,limit:10});
    assert.notEqual(r.status,"solution");
    assert.equal(r.attempts[0].match,"composed");
    assert.ok(r.attempts[0].sources.includes(saved.experiment));
    assert.equal(r.attempts[0].status,"sample-rejected");
    assert.equal(r.knowledgeReuse.selected,undefined);
    assert.equal((await s.status({limit:0})).semanticHash,local.semanticHash);
  });
});

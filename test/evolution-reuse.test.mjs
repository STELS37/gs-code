import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {openEvolutionStore,writeEvolutionCatalog} from "../src/evolution.mjs";
import {createEvolutionRepairLookup} from "../src/evolution-reuse.mjs";
import {compileNativeTask} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";

const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
const hypothesis=problem=>({area:"agent",problem,hypothesis:"Reuse verified body replacements under the local typed task."});
const names=["f","g","h"],increments=[3,5,7];
const source=names.map(n=>"fn "+n+"(x:int)->int ensures result >= x = x+0;").join("\n");
const solution=names.map((n,i)=>"fn "+n+"(x:int)->int ensures result >= x = x+"+increments[i]+";").join("\n");
const goals=names.map((n,i)=>n+" = before.result+"+increments[i]);
const graph=s=>compileNative(s,{schema:nativeGraphSchema});
const wire=s=>exportNativeProgramGraph(graph(s));
function workspace(t){
  const d=mkdtempSync(path.join(tmpdir(),"gs-research-reuse-"));
  t.after(()=>rmSync(d,{recursive:true,force:true}));return d;
}
async function session(program,research,fn){
  const local=await createNativeEditSession({program,research,solver:"native",proofSpace:false});
  try{return await fn(local);}finally{await local.close();}
}
test("imported evidence solves a joint graph-native task under a search budget that otherwise fails",async t=>{
  const dir=workspace(t),author=openEvolutionStore(path.join(dir,"author")),peerDir=path.join(dir,"peer");
  const peer=openEvolutionStore(peerDir),program=graph(source),candidate=graph(solution);
  const cold=await session(program,peer,s=>s.repair({expectedRevision:0,goals,maxSites:3,maxTopologySteps:1,limit:0}));
  assert.equal(cold.status,"search-exhausted");
  assert.equal(cold.joint.topologySteps,1);
  const contribution=await author.contribute({proposal:hypothesis("Joint repair"),baseline:wire(source),candidate:wire(solution),goals});
  assert.equal(contribution.status,"positive");
  const catalog=path.join(dir,"catalog");
  writeEvolutionCatalog(catalog,author.exportBundle(contribution.proposal));
  const imported=await peer.sync({peer:catalog});
  assert.equal(imported.receiptsCompared,1);
  assert.equal(imported.divergentReceipts,0);
  const permuted=[goals[2],goals[0],goals[1],goals[0]],before=peer.find({limit:0}).revision;
  await session(program,peer,async s=>{
    const r=await s.repair({expectedRevision:0,goals:permuted,maxSites:3,maxCandidates:1,maxTopologySteps:1,limit:10});
    assert.equal(r.status,"solution");assert.equal(r.candidatesTried,1);
    assert.equal(r.knowledgeReuse.selected.match,"exact-task");
    assert.equal(r.knowledgeReuse.selected.experiment,contribution.experiment);
    assert.equal(r.knowledgeReuse.selected.evidence,contribution.evidence);
    assert.equal(r.knowledgeReuse.selected.current,true);
    assert.equal(r.preview.semanticHash,candidate.semanticHash);
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.status,"proven");
    assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.revision,1);
    assert.equal((await s.status({limit:0})).semanticHash,candidate.semanticHash);
    assert.equal((await s.run({expectedRevision:1,function:"g",arguments:{x:"10"}})).value,"15");
  });
  assert.equal(peer.find({limit:0}).revision,before,"reuse does not publish or duplicate program records");
  await session(program,peer,async s=>{
    const disabled=await s.repair({expectedRevision:0,goals,maxSites:3,maxTopologySteps:1,reuseResearch:false,limit:0});
    assert.equal(disabled.status,"search-exhausted");assert.equal(disabled.knowledgeReuse,undefined);
    const tooFewSites=await s.repair({expectedRevision:0,goals,maxSites:1,limit:0});
    assert.notEqual(tooFewSites.status,"solution");
    assert.equal(tooFewSites.knowledgeReuse,undefined);
  });
});

test("portable body replacements are reverified in a different program context without overwriting unrelated code",async t=>{
  const dir=workspace(t),store=openEvolutionStore(path.join(dir,"research"));
  const published=await store.contribute({proposal:hypothesis("Contextual repair"),baseline:wire(source),candidate:wire(solution),goals});
  const extra="fn independent(x:int)->int ensures result == x+42 = x+42;";
  const program=graph(extra+"\n"+source),expected=graph(extra+"\n"+solution);
  await session(program,store,async s=>{
    const r=await s.repair({expectedRevision:0,goals,maxSites:3,maxCandidates:1,maxTopologySteps:1,brief:true});
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.selected.match,"contextual");
    assert.equal(r.knowledgeReuse.selected.experiment,published.experiment);
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    const p=await s.export({expectedRevision:0,id:r.preview.id,format:"ir"});
    assert.equal(p.program.semanticHash,expected.semanticHash);
    const accepted=await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal(accepted.revision,1);
    assert.equal((await s.run({expectedRevision:1,function:"independent",arguments:{x:"3"}})).value,"45");
  });
});

test("a changed callee invalidates a previously successful body; ordinary synthesis continues",async t=>{
  const dir=workspace(t),store=openEvolutionStore(path.join(dir,"research"));
  const baseline="fn h(x:int)->int ensures result == x = x; fn f(x:int)->int ensures result >= x = h(x);";
  const candidate="fn h(x:int)->int ensures result == x = x; fn f(x:int)->int ensures result >= x = x+1;";
  const task=["f = before.result+1"];
  const saved=await store.contribute({proposal:hypothesis("Changed callee"),baseline,candidate,goals:task});
  assert.equal(saved.status,"positive");
  const changed="fn h(x:int)->int ensures result == x+10 = x+10; fn f(x:int)->int ensures result >= x = h(x);";
  await session(compileNative(changed),store,async s=>{
    const r=await s.repair({expectedRevision:0,goals:task,limit:20});
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.considered,1);
    assert.equal(r.knowledgeReuse.selected,undefined);
    assert.equal(r.attempts[0].kind,"research-reuse");
    assert.equal(r.attempts[0].status,"sample-rejected");
    assert.equal(r.preview.taskGoals.status,"proven");
    assert.equal(r.preview.behaviorImpact.unexpectedChanges,0);
    await s.accept({expectedRevision:0,id:r.preview.id});
    assert.equal((await s.run({expectedRevision:1,function:"f",arguments:{x:"0"}})).value,"11");
    assert.equal((await s.run({expectedRevision:1,function:"h",arguments:{x:"0"}})).value,"10");
  });
});

test("local caller behavior is not authorized by a foreign proof",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"research"));
  const baseline="fn f(x:int)->int ensures result >= x = x;";
  const candidate="fn f(x:int)->int ensures result >= x = x+1;";
  const task=["f = before.result+1"];
  const saved=await store.contribute({proposal:hypothesis("Preserve local callers"),baseline,candidate,goals:task});
  assert.equal(saved.status,"positive");
  const program=compileNative(baseline+" fn caller(x:int)->int ensures result >= x = f(x);");
  await session(program,store,async s=>{
    const result=await s.repair({expectedRevision:0,goals:task,maxCandidates:1,limit:10});
    assert.notEqual(result.status,"solution");
    assert.equal(result.attempts[0].kind,"research-reuse");
    assert.equal(result.attempts[0].status,"rejected");
    assert.equal(result.attempts[0].goals,"proven");
    assert.equal(result.knowledgeReuse.selected,undefined);
    assert.equal((await s.status({limit:0})).semanticHash,program.semanticHash);
  });
});

test("negative evidence, nonmatching typed goals and contract-changing experiments do not become repair patches",async t=>{
  const store=openEvolutionStore(path.join(workspace(t),"research"));
  const baseline="fn f(x:int)->int ensures result >= x = x;";
  const task=["f = before.result+1"];
  const wrong=await store.contribute({proposal:hypothesis("Wrong result"),baseline,
    candidate:"fn f(x:int)->int ensures result >= x = x+2;",goals:task});
  assert.equal(wrong.status,"negative");
  const other=await store.contribute({proposal:hypothesis("Other task"),baseline,
    candidate:"fn f(x:int)->int ensures result >= x = x+2;",goals:["f = before.result+1+1"]});
  assert.equal(other.status,"positive");
  const changed=await store.contribute({proposal:hypothesis("Changed contract"),baseline,
    candidate:"fn f(x:int)->int ensures result == x+1 = x+1;",goals:task});
  assert.equal(changed.status,"positive");
  const p=compileNative(baseline);
  await session(p,store,async s=>{
    const r=await s.repair({expectedRevision:0,goals:task,limit:10});
    assert.equal(r.status,"solution");
    assert.equal(r.knowledgeReuse,undefined);
    assert.ok(r.attempts.every(a=>a.kind!=="research-reuse"));
  });
});

test("sparse research recipes are reused, isolated from caller mutations and bounded",()=>{
  const baseline=graph(source),candidate=graph(solution),task=compileNativeTask(baseline,goals);
  const experiments=["experiment"],records=new Map([
    ["experiment",{id:"experiment",baseline:"before",candidate:"after",goals:task.goals}],
    ["before",{semanticHash:baseline.semanticHash}],["after",{semanticHash:candidate.semanticHash}]
  ]);
  let reads=0;
  const config={experiments,summary:key=>records.get(key),
    read:key=>{reads++;return key==="before"?baseline:candidate;},readProgram:p=>p,
    evidenceFor:()=>[{id:"proof",evaluator:"current",verdict:"positive"}],evaluatorIdentity:()=>"current"};
  const cached=createEvolutionRepairLookup(config),request={program:baseline,goals:task.goals,maxSites:3};
  const first=[...cached.lookup(request)][0],original=structuredClone(first.operations);
  assert.equal(reads,2);
  first.operations[0].expectedNode="tampered";
  assert.deepEqual([...cached.lookup(request)][0].operations,original);
  assert.equal(reads,2);
  assert.equal([...cached.lookup({...request,maxSites:1})].length,0);
  const uncached=createEvolutionRepairLookup({...config,cacheBytes:0});
  [...uncached.lookup(request)];[...uncached.lookup(request)];
  assert.equal(reads,6);
});

test("research lookup failure preserves native repair; the selected provenance remains compact over MCP",async t=>{
  const dir=workspace(t),dirStore=path.join(dir,"research"),store=openEvolutionStore(dirStore);
  const saved=await store.contribute({proposal:hypothesis("MCP joint solution"),baseline:source,candidate:solution,goals});
  assert.equal(saved.status,"positive");
  const file=path.join(dir,"native.gs");writeFileSync(file,source);
  const client=new Client({name:"research-reuse-test",version:"1.0.0"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file,"--evolution-store",dirStore]}));
    const request={expectedRevision:0,goals,maxSites:3,maxCandidates:1,maxTopologySteps:1,brief:true};
    const r=await client.callTool({name:"gs_native_repair",arguments:request});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    const reply=r.structuredContent;
    assert.equal(reply.status,"solution");
    assert.equal(reply.knowledgeReuse.selected.experiment,saved.experiment);
    assert.equal(reply.preview.taskGoals.status,"proven");
    assert.equal(reply.operations,undefined);
    assert.equal(reply.knowledgeReuse.selected.operations,undefined);
  }finally{await client.close();}
  const unavailable={...store,repairCandidates(){throw new Error("Research data unavailable");}};
  await session(compileNative(source),unavailable,async s=>{
    const r=await s.repair({expectedRevision:0,goals,maxSites:3,maxTopologySteps:200,limit:0});
    assert.equal(r.status,"solution");assert.equal(r.knowledgeReuse.lookupUnavailable,true);
    assert.equal(r.knowledgeReuse.selected,undefined);
  });
});

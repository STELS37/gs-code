import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync,readdirSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {createNativeEditSession} from "../src/native-edit-session.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {summarizeResearch} from "../src/evolution-friction.mjs";

function workspace(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-research-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const source=["privateAlpha","privateBeta","privateGamma"].map(name=>
  "fn "+name+"(x:int) -> int ensures result >= x = x+0;").join("\n");
const goals=["privateAlpha = before.result+3","privateBeta = before.result+5","privateGamma = before.result+7"];
const unknownSource='fn confidentialName(s:text) -> bool ensures result = s == "private-text-value";';
const limited={maxSites:3,maxTopologySteps:1};
const find=(report,code)=>report.items.find(r=>r.code===code);
const request=(s,opts={})=>s.repair({expectedRevision:0,goals,limit:0,...opts});

test("real native repair produces durable canonical hypotheses independent of pagination, retries and goal order",async t=>{
  const dir=workspace(t),a=openEvolutionStore(dir),b=openEvolutionStore(dir);
  const s=await createNativeEditSession({source,research:a}),peer=await createNativeEditSession({source,research:b});
  try{
    const first=await request(s,limited);
    assert.equal(first.status,"search-exhausted");
    assert.equal(first.joint.exhausted,true);
    const lead=find(await s.research(),"topology-budget");
    assert.equal(lead.currentCases,1);
    assert.equal(a.get(lead.example).body.facts.topologyBudget,1);
    assert.equal(a.get(lead.proposal).kind,"proposal");
    const retry=await request(s,{...limited,goals:[goals[2],goals[0],goals[1],goals[0]]});
    assert.equal(retry.status,"search-exhausted");
    assert.equal((await s.research()).capture.reused,1);
    const fromPeer=await request(peer,limited);
    assert.equal(fromPeer.status,"search-exhausted");
    assert.equal((await peer.research()).capture.reused,1);
    assert.equal(a.find({kind:"friction"}).total,1);

    const miss=await request(s,{maxSites:2});
    assert.equal(miss.status,"no-solution-in-search-space");
    const report=await s.research();
    assert.equal(report.total,2);
    assert.equal(report.distinctCases,1);
    assert.equal(report.signals,2);
    assert.equal(find(report,"repair-space-miss").currentCases,1);
    const recovered=await request(s,{maxSites:3,brief:true});
    assert.equal(recovered.status,"solution");
    assert.equal(recovered.preview.taskGoals.status,"proven");
    await s.accept({expectedRevision:0,id:recovered.preview.id,brief:true});
    assert.equal((await s.status({limit:0})).revision,1);
    assert.equal((await s.run({expectedRevision:1,function:"privateAlpha",arguments:{x:10}})).value,"13");
    // Successful later work does not erase the observed search limitation.
    const reopened=openEvolutionStore(dir).research();
    assert.equal(reopened.total,2);
    assert.equal(reopened.distinctCases,1);
    assert.equal(reopened.signals,2);
    assert.equal(a.research({limit:1}).remaining,1);
    assert.equal(a.research({code:"topology-budget"}).total,1);
    const record=a.get(lead.example);
    assert.deepEqual(Object.keys(record.body).sort(),["caseHash","code","evaluator","facts","proposal","stage"]);
    const saved=JSON.stringify(record);
    for(const value of ["privateAlpha","privateBeta","privateGamma","before.result","counterexample","arguments"])
      assert.equal(saved.includes(value),false);
    const bundle=a.exportBundle(lead.proposal);
    assert.deepEqual(bundle.records.map(r=>r.kind),["proposal"]);
    await assert.rejects(openEvolutionStore(path.join(dir,"foreign")).importBundle({
      schema:bundle.schema,records:[...bundle.records,record]
    }),/local research signals/);
  }finally{await s.close();await peer.close();}
});

test("unknown mathematical obligations are captured, ordinary errors and unreachable task domains are not research defects",async t=>{
  const store=openEvolutionStore(workspace(t));
  const initial=await createNativeEditSession({source:unknownSource,research:store});
  try{
    assert.equal((await initial.status({limit:1})).functions[0].status,"unknown");
    const lead=find(await initial.research(),"contract-undecided");
    assert.equal(lead.currentCases,1);
    assert.deepEqual(store.get(lead.example).body.facts,{unknown:1,obligations:1});
    assert.equal(JSON.stringify(store.get(lead.example)).includes("private-text-value"),false);
  }finally{await initial.close();}
  const preview=await createNativeEditSession({source:'fn confidentialName(s:text) -> bool ensures result = true;',research:store});
  try{
    const target={function:"confidentialName",section:"body",path:[]};
    const node=await preview.inspect({expectedRevision:0,target});
    const checked=await preview.preview({expectedRevision:0,limit:0,operations:[
      {kind:"replace-expression",target,expectedNode:node.nodeHash,expression:{op:"eq",args:[
        {op:"var",name:"s"},{op:"literal",type:"text",value:"private-text-value"}]}}]});
    assert.equal(checked.status,"unknown");
    assert.equal(checked.affected.length,0);
    assert.equal(checked.affectedTotal,1);
    const lead=find(await preview.research(),"contract-undecided");
    assert.equal(lead.currentCases,2);
    assert.ok(lead.stages.includes("preview"));
  }finally{await preview.close();}
  const source2="fn compare(x:int,y:int) -> bool ensures true = x < y;";
  const session=await createNativeEditSession({source:source2,research:store});
  try{
    const state=await session.status({limit:0}),before=store.research().signals;
    const conflict=await session.repair({expectedRevision:0,goals:["compare = true","compare = false"],limit:0});
    assert.equal(conflict.status,"conflicting-goals");
    const unreachable=await session.repair({expectedRevision:0,goals:[{function:"compare",when:{op:"literal",value:false},
      ensures:[{op:"var",name:"after.result"}]}],limit:0});
    assert.equal(unreachable.status,"not-established");
    assert.equal(store.research().signals,before);
    const target={function:"compare",section:"body",path:[]};
    const inspect=await session.inspect({expectedRevision:0,target});
    const change=await session.preview({expectedRevision:0,operations:[
      {kind:"replace-operator",target,expectedNode:inspect.nodeHash,operator:"gte"}],limit:0});
    assert.equal(change.behaviorImpact.status,"changed");
    assert.equal(store.research().signals,before);
    await assert.rejects(session.repair({expectedRevision:9,goals:["compare = true"]}),/Stale native revision/);
    assert.equal(store.research().signals,before);
    assert.equal((await session.status({limit:0})).semanticHash,state.semanticHash);
    const limitedResult=await session.repair({expectedRevision:0,goals:["compare = x >= y"],maxCandidates:1});
    assert.equal(limitedResult.status,"search-exhausted");
    assert.equal(find(await session.research(),"candidate-budget").currentCases,1);
  }finally{await session.close();}
});

test("signal coalescing preserves first observed facts and ranks distinct current cases, not repeated calls",t=>{
  const store=openEvolutionStore(workspace(t));
  const event={stage:"repair",code:"candidate-budget",caseHash:"a".repeat(64),facts:{candidates:1}};
  const a=store.recordFriction(event);
  assert.equal(a.inserted,2);
  const b=store.recordFriction({...event,facts:{candidates:99}});
  assert.equal(b.inserted,0);
  assert.equal(a.record.id,b.record.id);
  assert.equal(b.record.body.facts.candidates,1);
  store.recordFriction({...event,caseHash:"b".repeat(64)});
  store.recordFriction({...event,stage:"synthesis"});
  store.recordFriction({...event,code:"repair-space-miss"});
  const result=store.research();
  assert.equal(result.items[0].code,"candidate-budget");
  assert.equal(result.items[0].currentCases,2);
  assert.equal(result.items[0].signals,3);
  assert.equal(result.distinctCases,2);
  assert.equal(result.signals,4);
  assert.throws(()=>store.recordFriction({...event,facts:{source:"never accepted"}}));
  const history={...a.record,body:{...a.record.body,evaluator:"c".repeat(64)}};
  assert.equal(summarizeResearch([a.record,history],a.record.body.evaluator).items[0].evaluatorCount,2);
  assert.equal(summarizeResearch([a.record,history],a.record.body.evaluator,{currentOnly:true}).signals,1);
});

test("observer write failure is advisory and visible; native proof and accepted revision are unchanged",async()=>{
  const sink={recordFriction(){throw new Error("simulated research storage error");},research(){return {items:[]};}};
  const session=await createNativeEditSession({source:unknownSource,research:sink});
  try{
    const status=await session.status({limit:1});
    assert.equal(status.functions[0].status,"unknown");
    assert.equal(status.research.errors,1);
    assert.equal((await session.research()).capture.errors,1);
    assert.equal((await session.run({expectedRevision:0,function:"confidentialName",arguments:{s:"private-text-value"}})).value,true);
  }finally{await session.close();}
});

test("real native MCP, CLI and evolution MCP use the same automatic research catalog",async t=>{
  const dir=workspace(t),file=path.join(dir,"program.gs"),catalog=path.join(dir,"research"),cache=path.join(dir,"cache");
  writeFileSync(file,source);
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const client=new Client({name:"gs-native-research-test",version:"1.0.0"});
  const evolution=new Client({name:"gs-evolution-research-test",version:"1.0.0"});
  const call=async(c,name,args={})=>{
    const r=await c.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));
    return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--native",file,"--evolution-store",catalog,"--proof-cache",cache]}));
    assert.ok((await client.listTools()).tools.some(t=>t.name==="gs_native_research"));
    const result=await call(client,"gs_native_repair",{expectedRevision:0,goals,limit:0,...limited});
    assert.equal(result.status,"search-exhausted");
    const native=await call(client,"gs_native_research");
    assert.equal(native.capture.recorded,1);
    assert.equal(native.items[0].code,"topology-budget");
    await evolution.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--evolution-store",catalog]}));
    const remote=await call(evolution,"gs_evolution_research");
    assert.equal(remote.items[0].proposal,native.items[0].proposal);
    assert.equal(remote.signals,1);
    const local=JSON.parse(execFileSync(process.execPath,[cli,"evolution",catalog,"research"],{encoding:"utf8"}));
    assert.deepEqual(local,remote);
    const {records}=await call(evolution,"gs_evolution_export",{proposal:remote.items[0].proposal});
    assert.deepEqual(records.map(r=>r.kind),["proposal"]);
    // Durable files contain no source text or user task parameters.
    const commits=path.join(catalog,"commits");
    const contents=readdirSync(commits).filter(f=>f.endsWith(".json")).map(f=>readFileSync(path.join(commits,f),"utf8")).join("");
    assert.equal(contents.includes("privateAlpha"),false);
    assert.equal(contents.includes("before.result"),false);
  }finally{await evolution.close();await client.close();}
});

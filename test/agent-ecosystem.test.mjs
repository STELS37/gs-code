import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync,readFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {ecosystemGuide} from "../src/agent-guide.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {openEvolutionStore} from "../src/evolution.mjs";
import {openNativeStateStore} from "../src/native-state-store.mjs";

const root=fileURLToPath(new URL("../",import.meta.url)),entry=path.join(root,"src/mcp-stdio.mjs"),cli=path.join(root,"src/cli.mjs");
const source=["f","g","h"].map(n=>"fn "+n+"(x:int) -> int ensures result >= x = x+0;").join("\n");
const goals=["f = before.result+3","g = before.result+5","h = before.result+7"];
const hypothesis={area:"agent",problem:"Research workflow portability",hypothesis:"Canonical contributions can be shared across independent agents and engineering modes."};
function workspace(t){
  const dir=mkdtempSync(path.join(tmpdir(),"gs-agent-ecosystem-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
async function connect(args,env){
  const client=new Client({name:"independent-gs-agent-test",version:"1.0.0"});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,...args],...(env?{env}:{})}));
  return client;
}
async function call(client,name,args={}){
  const result=await client.callTool({name,arguments:args});
  assert.notEqual(result.isError,true,JSON.stringify(result));
  assert.ok(result.structuredContent);
  return result.structuredContent;
}
async function guide(client,mode,connected=true){
  assert.match(client.getInstructions(),/gs_code_guide/);
  assert.match(client.getInstructions(),/contribute a reproducible hypothesis/);
  const tools=(await client.listTools()).tools.map(t=>t.name).sort();
  const result=await call(client,"gs_code_guide");
  const {identity,...body}=result;
  assert.equal(hashObject(body),identity);
  assert.equal(result.mode,mode);
  assert.deepEqual(result.tools,tools);
  assert.equal(result.researchConnected,connected);
  for(const flow of result.workflows){
    assert.equal(flow.available,flow.workflow.every(s=>tools.includes(s.tool)));
    for(const step of flow.workflow)assert.equal(step.available,tools.includes(step.tool));
  }
  assert.ok(result.workflows.some(w=>w.id===mode&&w.available));
  return result;
}

test("repository discovery manifest is generated from the canonical guide and matches the CLI",()=>{
  const manifest=JSON.parse(readFileSync(path.join(root,"gs-agent.json"),"utf8"));
  assert.deepEqual(manifest,ecosystemGuide());
  assert.deepEqual(JSON.parse(execFileSync(process.execPath,[cli,"guide"],{encoding:"utf8"})),manifest);
  assert.deepEqual(manifest.workflows.filter(w=>w.command).map(w=>w.id),["native","physical","tensor","language","language-gguf","state","relations","interop","research"]);
  for(const workflow of manifest.workflows)if(workflow.docs)
    assert.ok(existsSync(path.join(root,workflow.docs.split("#")[0])));
  assert.equal(manifest.portability.protocol,"gs-code/evolution-bundle-v1");
});

test("every engineering mode discovers its real tools and shares the default local contribution graph",async t=>{
  const dir=workspace(t),catalog=path.join(dir,"research"),native=path.join(dir,"native.gs"),stateFile=path.join(dir,"state.sqlite");
  writeFileSync(native,source);
  const modelPath=path.join(root,"examples/native-ledger-state.gs");
  const state=openNativeStateStore(stateFile,readFileSync(modelPath,"utf8"));
  try{state.initialize({balance:"100",savings:"0",frozen:false});}finally{state.close();}
  const modes=[
    ["native",["--native-graph",native]],
    ["physical",["--native-physical",path.join(root,"examples/native-physical.gs")]],
    ["tensor",["--native-tensor",path.join(root,"examples/native-tensor-transformer.gs")]],
    ["state",["--native-state",modelPath,"--state-store",stateFile]],
    ["relations",["--native-relations",path.join(root,"examples/native-logistics-relations.gs")]],
    ["interop",["--manifest",path.join(root,"examples/wallet/gs-code.json")]],
    ["research",["--evolution-store",catalog]]
  ];
  let proposal;
  for(const [mode,args] of modes){
    const client=await connect(args,{GS_CODE_EVOLUTION_STORE:catalog});
    try{
      const onboarding=await guide(client,mode);
      assert.equal(onboarding.community.status,"available");
      assert.ok(onboarding.tools.includes("gs_evolution_agenda"));
      assert.ok(onboarding.tools.includes("gs_evolution_advance"));
      if(mode==="tensor"){
        const graph=await call(client,"gs_tensor_describe",{includeGraph:true});
        const bindings=JSON.parse(readFileSync(path.join(root,"examples/native-tensor-input.json"),"utf8"));
        const comparison=await call(client,"gs_tensor_compare",{bindings});
        assert.equal(comparison.semanticHash,graph.semanticHash);
        assert.equal(comparison.equal,true);
        assert.equal(comparison.candidate.fusedAttention,graph.execution.fusedAttention);
        const result=await call(client,"gs_tensor_run",{bindings});
        assert.equal(result.outputs.result.data.length,9);
        const kv=await call(client,"gs_tensor_kv",{request:{op:"create",kvHeads:1,keyWidth:2,pageTokens:2}});
        const appended=await call(client,"gs_tensor_kv",{request:{op:"append",cache:kv.cache,keys:[1,2],values:[3,4],expectedRevision:0}});
        const fork=await call(client,"gs_tensor_kv",{request:{op:"fork",cache:kv.cache,expectedRevision:appended.revision}});
        const step=await call(client,"gs_tensor_kv",{request:{op:"step",cache:kv.cache,keys:[2,3],values:[4,5],queries:[1,1],expectedRevision:appended.revision,backend:"js"}});
        assert.equal(step.state.length,2);
        const old=await call(client,"gs_tensor_kv_attention",{cache:fork.cache,queries:[1,1],backend:"js"});
        assert.deepEqual(old.data,[3,4]);
        const group=await call(client,"gs_tensor_kv",{request:{op:"describe"}});
        assert.equal(group.uniquePages,1);
        assert.equal(group.caches,2);
        assert.equal((await call(client,"gs_tensor_kv",{request:{op:"release",cache:fork.cache}})).released,true);
      }
      if(mode==="physical"){
        const graph=await call(client,"gs_physical_describe",{}),code=await call(client,"gs_physical_compile",{});
        assert.equal(graph.semanticHash,code.evidence.semanticHash);
        assert.equal((await call(client,"gs_physical_check",{hex:code.hex})).status,"verified");
        const x86=await call(client,"gs_physical_compile",{target:"x86_64-sysv"});
        assert.equal(x86.evidence.semanticHash,code.evidence.semanticHash);
        assert.equal((await call(client,"gs_physical_check",{hex:x86.hex,target:x86.target})).status,"verified");
        assert.ok(graph.targets.includes("riscv32-ilp32"));
        const rv=await call(client,"gs_physical_compile",{target:"riscv32-ilp32"});
        assert.equal(rv.evidence.semanticHash,code.evidence.semanticHash);
        assert.equal((await call(client,"gs_physical_check",{hex:rv.hex,target:rv.target})).status,"verified");
        const placed=await call(client,"gs_physical_place",{hex:code.hex,codeBase:256,stackTop:536936448});
        assert.equal(placed.codeHash,code.evidence.codeHash);
        const run=await call(client,"gs_physical_run",{arguments:{x:"7",y:"3"},initial:{"536870912":"17","536870916":"23"},reads:["2","4"]});
        assert.equal(run.result,"16");assert.equal(run.state["536870916"],"27");
      }
      const result=await call(client,"gs_evolution_contribute",{proposal:hypothesis});
      assert.equal(result.status,"hypothesis");
      if(proposal)assert.equal(result.proposal,proposal);
      else proposal=result.proposal;
      const saved=await call(client,"gs_evolution_get",{id:proposal});
      assert.deepEqual(saved.body,hypothesis);
    }finally{await client.close();}
  }
  const shared=openEvolutionStore(catalog);
  assert.equal(shared.find({kind:"proposal",query:hypothesis.problem}).total,1);
  assert.ok(shared.find({kind:"proposal"}).total>1,"installed community catalog is seeded on demand");
  const revision=shared.agenda().revision;
  const standalone=await connect(["--native",native],{GS_CODE_EVOLUTION_STORE:catalog});
  try{
    const g=await guide(standalone,"native");
    assert.equal(g.workflows.find(w=>w.id==="research").available,true);
    assert.ok(g.tools.includes("gs_evolution_contribute"));
    assert.ok(g.tools.includes("gs_native_contribute"));
    assert.equal(shared.agenda().revision,revision,"repeated onboarding reuses already imported evidence");
  }finally{await standalone.close();}
});

test("an independent agent reproduces a real repair signal, verifies alternatives and shares a portable graph-native contribution",async t=>{
  const dir=workspace(t),file=path.join(dir,"program.gs"),catalog=path.join(dir,"research"),peerDir=path.join(dir,"peer");
  writeFileSync(file,source);
  const client=await connect(["--native-graph",file,"--evolution-store",catalog]);
  let bundle,trial;
  try{
    await guide(client,"native");
    const before=await call(client,"gs_native_status",{limit:0});
    const task=await call(client,"gs_native_task",{expectedRevision:0,goals});
    const failed=await call(client,"gs_native_repair",{expectedRevision:0,taskId:task.taskId,maxSites:3,maxTopologySteps:1,limit:0});
    assert.equal(failed.status,"search-exhausted");
    const lead=(await call(client,"gs_native_research",{code:"topology-budget"})).items[0];
    assert.equal(lead.currentCases,1);
    trial=await call(client,"gs_native_trial",{expectedRevision:0,taskId:task.taskId,signal:lead.example});
    assert.equal(trial.runs.length,2);
    assert.equal(trial.runs[0].status,"search-exhausted");
    assert.equal(trial.runs[0].budget.maxTopologySteps,1);
    assert.equal(trial.runs[0].solved,0);
    assert.equal(trial.runs[1].status,"solution");
    assert.equal(trial.runs[1].solved,1);
    assert.equal(trial.runs[1].semanticVerdict,"positive");
    assert.equal(trial.runs[1].externalChecks,0);
    const afterTrial=await call(client,"gs_native_status",{limit:0});
    assert.equal(afterTrial.revision,0);
    assert.equal(afterTrial.semanticHash,before.semanticHash);
    assert.deepEqual(afterTrial.pending,[]);
    const preview=await call(client,"gs_native_repair",{expectedRevision:0,taskId:task.taskId,maxSites:3,brief:true});
    assert.equal(preview.status,"solution");
    const direct=await call(client,"gs_native_contribute",{expectedRevision:0,id:preview.preview.id,proposal:trial.proposal});
    assert.equal(direct.experiment,trial.runs[1].experiment);
    assert.equal(direct.evidence,trial.runs[1].evidence);
    assert.equal(direct.status,"positive");
    assert.equal(direct.inserted,0);
    assert.equal(direct.reusedEvidence,true);
    assert.equal((await call(client,"gs_native_status",{limit:0})).revision,0);
    bundle=await call(client,"gs_evolution_export",{proposal:trial.proposal});
    assert.equal(bundle.records.some(r=>r.kind==="friction"),false);
    const programs=bundle.records.filter(r=>r.kind==="program");
    assert.equal(programs.length,2);
    assert.ok(programs.every(r=>r.body.program.schema==="gs-code/native-program-dag-v1"));
    assert.equal(bundle.records.filter(r=>r.kind==="observation").length,2);
    const bad=await client.callTool({name:"gs_native_trial",arguments:{expectedRevision:0,goals:["f = x+99"],signal:lead.example}});
    assert.equal(bad.isError,true);
    assert.match(bad.content[0].text,/does not match/);
  }finally{await client.close();}
  const peer=await connect(["--evolution-store",peerDir]);
  try{
    await guide(peer,"research");
    const imported=await call(peer,"gs_evolution_import",{bundle});
    assert.equal(imported.reproductions.length,2);
    assert.ok(imported.reproductions.every(r=>r.matched));
    const result=await call(peer,"gs_evolution_trial",{proposal:trial.proposal,experiment:trial.experiment,strategies:trial.definition.strategies});
    assert.equal(result.trial,trial.trial);
    assert.deepEqual(result.runs,trial.runs);
    const related=await call(peer,"gs_evolution_related",{experiment:trial.experiment});
    assert.equal(related.total,2);
    const comparison=await call(peer,"gs_evolution_compare",{experiment:trial.experiment,objectives:[{name:"emitted-js-size",unit:"bytes",direction:"min"}]});
    assert.equal(comparison.comparable,1);
    const again=await call(peer,"gs_evolution_export",{proposal:trial.proposal});
    assert.deepEqual(again,bundle);
  }finally{await peer.close();}
});

test("independent MCP workers share one semantic research claim and publish one receipt",async t=>{
  const dir=workspace(t),catalog=path.join(dir,"shared"),a=await connect(["--evolution-store",catalog]);
  let b;
  try{
    b=await connect(["--evolution-store",catalog]);
    const p=await call(a,"gs_evolution_propose",{area:"proof",problem:"Parallel community verification",
      hypothesis:"Equivalent polynomial candidates need one shared verification"});
    const ex=await call(a,"gs_evolution_experiment",{proposal:p.record.id,
      baseline:"fn f(x:int)->int=x*x+2*x+1;",candidate:"fn f(x:int)->int=(x+1)*(x+1);"});
    const work=(await call(a,"gs_evolution_agenda",{actions:["verify"]})).items[0];
    assert.equal(work.experiment,ex.record.id);
    const results=await Promise.all([call(a,"gs_evolution_advance",{work:work.id}),call(b,"gs_evolution_advance",{work:work.id})]);
    assert.equal(results.filter(r=>r.status==="verified").length,1);
    assert.equal(results.find(r=>r.status==="verified").verdict,"positive");
    assert.equal((await call(b,"gs_evolution_find",{kind:"evidence",experiment:ex.record.id})).total,1);
    assert.equal((await call(b,"gs_evolution_agenda",{actions:["verify"]})).total,0);
    assert.equal((await call(a,"gs_evolution_agenda")).items[0].action,"measure");
  }finally{await b?.close();await a.close();}
});

test("one-call contributions validate complete cases and reuse verified evidence",async t=>{
  const store=openEvolutionStore(workspace(t)),before=store.find({limit:0}).total;
  await assert.rejects(store.contribute({proposal:hypothesis,baseline:"fn f(x:int)->int=x;"}),/both baseline and candidate/);
  assert.equal(store.find({limit:0}).total,before);
  const input={proposal:hypothesis,baseline:"fn f(x:int)->int=x*x+2*x+1;",candidate:"fn f(x:int)->int=(x+1)*(x+1);"};
  const first=await store.contribute(input),second=await store.contribute(input);
  assert.equal(first.status,"positive");
  assert.equal(second.experiment,first.experiment);
  assert.equal(second.evidence,first.evidence);
  assert.equal(second.inserted,0);
  assert.equal(second.reusedEvidence,true);
  assert.equal(store.exportBundle(first.proposal).records.length,6);
});

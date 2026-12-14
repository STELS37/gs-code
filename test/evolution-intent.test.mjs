import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "../scripts/stdio-fixture.mjs";
import {openEvolutionStore,writeEvolutionCatalog,readEvolutionCatalog} from "../src/evolution.mjs";
import {compileNative} from "../src/native-language.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {describeSelfhost,selfhostComponent} from "../src/selfhost/describe.mjs";

const before="fn f(x:int)->int=x*x+2*x+1; fn g(x:int)->int=x;";
const equivalent="fn f(x:int)->int=(x+1)*(x+1); fn g(x:int)->int=x;";
const next="fn f(x:int)->int=(x+1)*(x+1); fn g(x:int)->int=x+1;";
const component="test/math";
const decision={component,functionName:"f",category:"decision",objective:"Use exact integer arithmetic",
  rationale:"Preserve the declared mathematics without rounding",provenance:"test scenario"};
function workspace(t){
  const dir=mkdtempSync(join(tmpdir(),"gs-intent-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;
}
const identity=source=>compileNative(source).semanticHash;
const rehash=record=>{const {id,...body}=record;return {...body,id:hashObject(body)};};

test("intent has a canonical subject, distinct evidence classes and explicit revision history",async t=>{
  const dir=workspace(t),store=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const p=store.propose({area:"compiler",problem:"Repeated arithmetic",hypothesis:"Factor exact expressions"}).record;
  const experiment=store.experiment({proposal:p.id,baseline:before,candidate:equivalent}).record;
  const evidence=(await store.verify(experiment.id)).record;
  assert.equal(evidence.body.report.verdict,"positive");
  const observation=store.observe({proposal:p.id,experiment:experiment.id,contributor:"test-agent",outcome:"negative",
    context:"synthetic measurement for testing evidence classification",metrics:[{name:"elapsed",unit:"ms",baseline:1,candidate:2}]}).record;
  const refs=[{kind:"proposal",id:p.id},{kind:"evidence",id:evidence.id},{kind:"observation",id:observation.id}];
  const request={...decision,program:before,alternatives:["B","A","B"],evidence:[...refs,refs[0]]};
  const first=store.recordIntent(request);
  assert.equal(first.inserted,1,"the program was already retained by its experiment");
  const same=peer.recordIntent({...request,program:"// comment\n"+before,alternatives:["A","B"],evidence:refs.reverse()});
  assert.equal(same.record.id,first.record.id);
  assert.equal(same.inserted,0);
  const context=store.intentContext({component,semanticHash:identity(before),functionName:"f"});
  assert.equal(context.total,1);
  const selected=context.items[0];
  assert.equal(selected.applicability,"exact");
  assert.equal(selected.history,"head");
  assert.deepEqual(selected.alternatives,["A","B"]);
  assert.equal(selected.evidence.find(r=>r.kind==="proposal").verification,"hypothesis");
  assert.equal(selected.evidence.find(r=>r.kind==="observation").verification,"reported-measurement");
  assert.equal(selected.evidence.find(r=>r.kind==="observation").outcome,"negative");
  assert.equal(selected.evidence.find(r=>r.kind==="evidence").verification,"current-evaluator");
  assert.equal(selected.evidence.find(r=>r.kind==="evidence").verdict,"positive");
  assert.equal(store.intentContext({component}).items[0].applicability,"unresolved");
  assert.equal(store.intentContext({component,functionName:"g"}).total,0);
  const goal=peer.recordIntent({component,category:"goal",objective:"Reduce redundant arithmetic",rationale:"Cost matters independently of correctness",program:next}).record;
  const replacement=peer.recordIntent({...decision,program:next,rationale:"Retained after the new program was reviewed",
    supersedes:[first.record.id,first.record.id]}).record;
  const current=store.intentContext({component,semanticHash:identity(next),functionName:"f"});
  assert.equal(current.total,3);
  assert.equal(current.items.at(-1).id,first.record.id);
  assert.equal(current.items.at(-1).applicability,"historical");
  assert.equal(current.items.at(-1).history,"superseded");
  assert.deepEqual(current.items.at(-1).successors,[replacement.id]);
  assert.deepEqual(new Set(store.intentContext({component,semanticHash:identity(next),includeHistory:false}).items.map(r=>r.id)),new Set([goal.id,replacement.id]));
  const count=store.find().total;
  assert.throws(()=>store.recordIntent({...decision,program:next,functionName:"missing"}),/function is absent/);
  assert.throws(()=>store.recordIntent({...decision,program:next,component:"unrelated",supersedes:[first.record.id]}),/different subject/);
  assert.throws(()=>store.recordIntent({...decision,program:next,evidence:[{kind:"proposal",id:observation.id}]}),/missing proposal/);
  assert.equal(store.find().total,count,"invalid semantic knowledge cannot partially append its program");
  assert.deepEqual(openEvolutionStore(dir).intentContext({component,semanticHash:identity(next)}),store.intentContext({component,semanticHash:identity(next)}));
});

test("intent successors and their complete evidence graph survive unordered export, import and peer reconciliation",async t=>{
  const dir=workspace(t),store=openEvolutionStore(join(dir,"source")),peer=openEvolutionStore(join(dir,"peer"));
  const p=store.propose({area:"compiler",problem:"Arithmetic cost",hypothesis:"Factor exact expressions"}).record;
  const ex=store.experiment({proposal:p.id,baseline:before,candidate:equivalent}).record;
  const evidence=(await store.verify(ex.id)).record;
  const a=store.recordIntent({...decision,program:before,evidence:[{kind:"evidence",id:evidence.id},{kind:"proposal",id:p.id}]}).record;
  const b=store.recordIntent({...decision,program:equivalent,supersedes:[a.id]}).record;
  const c=store.recordIntent({...decision,program:next,supersedes:[b.id,a.id]}).record;
  const bundle=store.exportBundle(c.id);
  const intents=bundle.records.filter(r=>r.kind==="intent");
  assert.deepEqual(intents.map(r=>r.id),[a.id,b.id,c.id]);
  assert.ok(bundle.records.some(r=>r.id===evidence.id));
  const imported=await peer.importBundle({...bundle,records:[...bundle.records].reverse()});
  assert.equal(imported.inserted,bundle.records.length);
  assert.equal(imported.reproductions.length,1);
  assert.equal(imported.reproductions[0].matched,true);
  assert.equal((await peer.importBundle(bundle)).inserted,0);
  const query={component,semanticHash:identity(next)};
  assert.deepEqual(peer.intentContext(query).items,store.intentContext(query).items);
  const catalog=join(dir,"catalog");
  assert.equal(writeEvolutionCatalog(catalog,bundle).inserted,bundle.records.length);
  assert.deepEqual(readEvolutionCatalog(catalog),bundle);
  const remote=openEvolutionStore(join(dir,"remote"));
  await remote.sync({peer:catalog});
  assert.deepEqual(remote.intentContext(query).items,store.intentContext(query).items);
  const forged=rehash({...c,body:{...c.body,functionName:"missing",supersedes:[]}});
  const rejected=openEvolutionStore(join(dir,"rejected"));
  await assert.rejects(rejected.importBundle({...bundle,records:[...bundle.records.filter(r=>r.id!==c.id),forged]}),/function is absent/);
  assert.equal(rejected.find().total,0);
});

test("a real agent records intent and obtains current goals with compiled self-description, not Markdown",async t=>{
  const root=new URL("../",import.meta.url),dir=workspace(t);
  const source=readFileSync(new URL("src/selfhost/affine.gs",root),"utf8");
  const client=new Client({name:"gs-intent-integration",version:"1"});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,
      args:[fileURLToPath(new URL("src/mcp-stdio.mjs",root)),"--evolution-store",dir],
      env:{GS_CODE_EVOLUTION_STORE:dir}}));
    const call=async(name,args)=>{
      const result=await client.callTool({name,arguments:args});
      assert.notEqual(result.isError,true,JSON.stringify(result));
      return result.structuredContent;
    };
    const record=await call("gs_evolution_intent",{component:selfhostComponent("affine"),category:"goal",
      functionName:"circle_radius",program:source,objective:"Retain the integer circle identity",
      rationale:"The math kernel is shared by emitters"});
    const selected=await call("gs_code_guide",{topic:"selfhost",module:"affine",functionName:"circle_radius",includeIntent:true,verify:true});
    const module=selected.modules[0];
    assert.equal(module.intent.items[0].id,record.record.id);
    assert.equal(module.intent.items[0].applicability,"exact");
    assert.equal(module.functions[0].verification.status,"proven");
    const direct=await describeSelfhost({module:"affine",functionName:"circle_radius",includeIntent:true,verify:true},
      {intentContext:openEvolutionStore(dir).intentContext});
    assert.deepEqual(JSON.parse(JSON.stringify(direct)),selected);
    const cli=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL("src/cli.mjs",root)),
      "guide","selfhost",JSON.stringify({module:"affine",functionName:"circle_radius",includeIntent:true,verify:true})],
      {encoding:"utf8",env:{...process.env,GS_CODE_EVOLUTION_STORE:dir,GS_CODE_EVOLUTION_PEERS:"[]"}}));
    assert.ok(cli.modules[0].intent.items.some(r=>r.id===record.record.id&&r.applicability==="exact"));
    const noStore=await describeSelfhost({module:"affine",includeIntent:true});
    assert.equal(noStore.modules[0].intent.status,"unavailable");
  }finally{await client.close();}
});


test("a typed intent directly drives the existing synthesis and independent evidence engine",async t=>{
  const store=openEvolutionStore(workspace(t)),source="fn f(x:int)->int=x;";
  const proposal=store.propose({area:"compiler",problem:"Increment the exact return value",hypothesis:"A literal edit meets the typed goal"}).record;
  const saved=store.recordIntent({component:"test/executable",category:"goal",functionName:"f",
    objective:"Increment the exact return value",rationale:"Preserve the admissible input domain",
    program:source,goals:["f = before.result + 1"],evidence:[{kind:"proposal",id:proposal.id}]}).record;
  assert.equal(saved.body.task.baseline,identity(source));
  assert.ok(saved.body.task.goalsHash);
  assert.equal(store.intentContext({component:"test/executable",semanticHash:identity(source)}).items[0].task.goalsHash,saved.body.task.goalsHash);
  const result=await store.trial({proposal:proposal.id,intent:saved.id,strategies:[{}]});
  assert.equal(result.intent,saved.id);
  assert.ok(result.runs.some(r=>r.solved===1&&r.semanticVerdict==="positive"));
  const solved=result.runs.find(r=>r.solved===1);
  assert.equal(store.get(solved.evidence).body.report.goals.status,"proven");
  const bad=rehash({...saved,body:{...saved.body,task:{...saved.body.task,goalsHash:"0".repeat(64)}}});
  const peer=openEvolutionStore(join(workspace(t),"peer"));
  const bundle=store.exportBundle(saved.id);
  await assert.rejects(peer.importBundle({...bundle,records:bundle.records.map(r=>r.id===saved.id?bad:r)}),/intent task does not match/);
  assert.equal(peer.find().total,0);
});

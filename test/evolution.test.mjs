import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/client";
import {StdioClientTransport} from "@modelcontextprotocol/client/stdio";
import {hashObject} from "../src/snapshot.mjs";
import {openEvolutionStore,readEvolutionCatalog,writeEvolutionCatalog} from "../src/evolution.mjs";

const p={area:"compiler",problem:"Repeated arithmetic",hypothesis:"Factor equivalent expressions"};
const before="fn f(x:int)->int=x*x+2*x+1;";
const after="fn f(x:int)->int=(x+1)*(x+1);";
function workspace(t){const dir=mkdtempSync(path.join(tmpdir(),"gs-evolution-test-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
function setup(s,proposal=p,baseline=before,candidate=after,goals){
  const pr=s.propose(proposal).record;
  const ex=s.experiment({proposal:pr.id,baseline,candidate,goals}).record;
  return {pr,ex};
}
function rehash(record){const {id,...body}=record;return {...body,id:hashObject(body)};}
test("canonical experiment and program reuse across proposals, concurrent readers and reopen",async t=>{
  const dir=workspace(t),s=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const {pr,ex}=setup(s);
  assert.equal(peer.propose({...p,problem:"  Repeated arithmetic  "}).record.id,pr.id);
  const second=setup(peer,{...p,hypothesis:"Try factorization"},"// comment\n"+before,after);
  assert.equal(second.ex.id,ex.id);
  assert.equal(s.find({kind:"program"}).total,2);
  assert.equal(s.find({kind:"experiment"}).total,1);
  assert.equal(s.find({kind:"link"}).total,2);
  assert.equal(s.find({kind:"experiment",proposal:pr.id}).total,1);
  const [verified,parallel]=await Promise.all([s.verify(ex.id),peer.verify(ex.id)]);
  assert.equal(verified.record.body.report.verdict,"positive");
  assert.ok(verified.record.body.report.certificates.some(c=>c.kind==="behavior"));
  assert.equal(parallel.record.id,verified.record.id);
  assert.equal(verified.inserted+parallel.inserted,1);
  assert.equal(Number(verified.reused)+Number(parallel.reused),1);
  const cached=await peer.verify(ex.id);
  assert.equal(cached.record.id,verified.record.id);
  assert.equal(cached.reused,true);
  assert.equal(openEvolutionStore(dir).find({kind:"evidence",experiment:ex.id}).total,1);
});
test("negative result is retained, intended goal cannot hide collateral regression, candidate contracts checked",async t=>{
  const s=openEvolutionStore(workspace(t));
  let {ex}=setup(s,p,"fn f(x:int)->int=x+1; fn g(x:int)->int=x;",
    "fn f(x:int)->int=x+2; fn g(x:int)->int=x+1;",["f = before.result + 1"]);
  let e=(await s.verify(ex.id)).record.body.report;
  assert.equal(e.verdict,"negative");
  assert.equal(e.goals.status,"proven");
  assert.equal(e.behavior.unexpectedChanges,1);
  assert.ok(e.behavior.functions.find(f=>f.name==="g").counterexample);
  assert.ok(e.certificates.some(c=>c.kind==="goal"));
  ({ex}=setup(s,p,"fn f(x:int)->int=x;","fn f(x:int)->int ensures result>x = x;"));
  e=(await s.verify(ex.id)).record.body.report;
  assert.equal(e.verdict,"negative");
  assert.equal(e.contracts.status,"failed");
  assert.equal(s.find({kind:"evidence"}).total,2);
});
test("portable records merge atomically; claims are replayed, historical receipts remain distinct",async t=>{
  const dir=workspace(t),s=openEvolutionStore(path.join(dir,"a")),b=openEvolutionStore(path.join(dir,"b"));
  const {pr,ex}=setup(s);
  await s.verify(ex.id);
  const obs={proposal:pr.id,experiment:ex.id,contributor:"agent-A",outcome:"negative",context:"Node test",
    metrics:[{name:"runtime",unit:"ms",baseline:10,candidate:12}],reproduction:"npm test"};
  const note=s.observe(obs);
  assert.equal(s.observe(obs).record.id,note.record.id);
  const bundle=s.exportBundle(pr.id);
  const imported=await b.importBundle({...bundle,records:[...bundle.records].reverse()});
  assert.equal(imported.inserted,bundle.records.length);
  assert.equal(imported.reproductions.length,1);
  assert.equal(imported.reproductions[0].matched,true);
  assert.equal((await b.importBundle(bundle)).inserted,0);
  const catalog=path.join(dir,"catalog");
  assert.equal(writeEvolutionCatalog(catalog,bundle).inserted,bundle.records.length);
  assert.equal(writeEvolutionCatalog(catalog,bundle).inserted,0);
  assert.deepEqual(readEvolutionCatalog(catalog),bundle);
  const record=bundle.records.find(r=>r.kind==="evidence");
  const forged=structuredClone(record);forged.body.report.verdict="negative";
  const bad={...bundle,records:bundle.records.map(r=>r.id===record.id?rehash(forged):r)};
  const c=openEvolutionStore(path.join(dir,"c"));
  await assert.rejects(c.importBundle(bad),/did not reproduce/);
  assert.equal(c.find().total,0);
  forged.body.evaluator="0".repeat(64);
  const history={...bundle,records:bundle.records.map(r=>r.id===record.id?rehash(forged):r)};
  const hist=await c.importBundle(history);
  assert.equal(hist.reproductions[0].matched,false);
  assert.equal(hist.reproductions[0].localVerdict,"positive");
  assert.deepEqual(c.find({kind:"evidence"}).items.map(r=>r.verification).sort(),["current-evaluator","historical-report"]);
  assert.equal((await c.verify(ex.id)).record.body.report.verdict,"positive");
  assert.throws(()=>b.observe({...obs,experiment:"1".repeat(64)}),/missing experiment/);
  const damaged=structuredClone(bundle);damaged.records[0].id="2".repeat(64);
  await assert.rejects(b.importBundle(damaged),/identity/);
});
test("CLI and real MCP client share the same store and export portable evidence",async t=>{
  const dir=workspace(t),store=path.join(dir,"store"),request=path.join(dir,"proposal.json");
  writeFileSync(request,JSON.stringify(p));
  const cli=fileURLToPath(new URL("../src/cli.mjs",import.meta.url));
  const entry=fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url));
  const result=JSON.parse(execFileSync(process.execPath,[cli,"evolution",store,"propose",request],{encoding:"utf8"}));
  const client=new Client({name:"gs-evolution-independent-test",version:"1.0.0"});
  const call=async(name,args={})=>{
    const r=await client.callTool({name,arguments:args});
    assert.notEqual(r.isError,true,JSON.stringify(r));return r.structuredContent;
  };
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry,"--evolution-store",store]}));
    assert.equal((await client.listTools()).tools.length,8);
    assert.equal((await call("gs_evolution_find",{kind:"proposal"})).items[0].id,result.record.id);
    const ex=await call("gs_evolution_experiment",{proposal:result.record.id,baseline:before,candidate:after});
    const e=await call("gs_evolution_verify",{experiment:ex.record.id});
    assert.equal(e.record.body.report.verdict,"positive");
    const bundle=await call("gs_evolution_export",{proposal:result.record.id});
    assert.equal(bundle.records.length,6);
    assert.equal((await call("gs_evolution_import",{bundle})).inserted,0);
  }finally{await client.close();}
});

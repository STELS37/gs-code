import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../scripts/dev-js-tests/stdio-fixture.mjs";
import {hashObject} from "../src/snapshot.mjs";
import {compileNativeTask} from "../src/native-proof.mjs";
import {compileNative} from "../src/native-language.mjs";
import {encodeNativeExpressionGraph} from "../src/native-expression-graph.mjs";
import {evolutionTaskKey} from "../src/evolution-analysis.mjs";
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
    const names=(await client.listTools()).tools.map(t=>t.name);
    assert.equal(new Set(names).size,names.length);
    for(const name of ["gs_evolution_find","gs_evolution_experiment","gs_evolution_verify","gs_evolution_related","gs_evolution_compare","gs_evolution_export","gs_evolution_import"])
      assert.ok(names.includes(name),name);
    assert.equal((await call("gs_evolution_find",{kind:"proposal"})).items[0].id,result.record.id);
    const ex=await call("gs_evolution_experiment",{proposal:result.record.id,baseline:before,candidate:after});
    const e=await call("gs_evolution_verify",{experiment:ex.record.id});
    assert.equal(e.record.body.report.verdict,"positive");
    const related=await call("gs_evolution_related",{baseline:before});
    assert.equal(related.items[0].experiment,ex.record.id);
    const objectives=[{name:"emitted-js-size",unit:"bytes",direction:"min"}];
    const comparison=await call("gs_evolution_compare",{experiment:ex.record.id,objectives});
    assert.equal(comparison.comparable,1);
    const request2=path.join(dir,"comparison.json");
    writeFileSync(request2,JSON.stringify({experiment:ex.record.id,objectives}));
    assert.deepEqual(JSON.parse(execFileSync(process.execPath,[cli,"evolution",store,"compare",request2],{encoding:"utf8"})),comparison);
    const bundle=await call("gs_evolution_export",{proposal:result.record.id});
    assert.equal(bundle.records.length,6);
    assert.equal((await call("gs_evolution_import",{bundle})).inserted,0);
  }finally{await client.close();}
});

test("semantic lookup finds renamed equivalent computations without merging distinct contracts or tasks",async t=>{
  const dir=workspace(t),s=openEvolutionStore(dir),peer=openEvolutionStore(dir);
  const baseline="fn f(x:int)->int=x*x+2*x+1; fn g(x:int)->int=x+3;";
  const candidate="fn f(x:int)->int=(x+1)*(x+1); fn g(x:int)->int=x+3;";
  const goals=["f = before.result","g = before.result"];
  const {ex:a}=setup(s,p,baseline,candidate,goals);
  const {ex:b}=setup(s,p,baseline,candidate,[goals[1],goals[0],goals[0]]);
  assert.notEqual(a.id,b.id);
  const {ex:c}=setup(s,p,baseline,candidate);
  const renamed="fn other(y:int)->int=(y+1)*(y+1); fn another(z:int)->int=z+3;";
  const {ex:d}=setup(s,p,renamed,renamed);
  const partial="fn f(x:int)->int requires x>=0 = x*x+2*x+1; fn g(x:int)->int=x+3;";
  const {ex:e}=setup(s,p,partial,partial);
  const unrelated="fn unrelated(x:int)->int=x+97;";
  setup(s,p,unrelated,unrelated);
  const first=s.related({baseline,goals});
  const byId=new Map(first.items.map(r=>[r.experiment,r]));
  assert.equal(first.total,5);
  assert.equal(byId.get(a.id).relation,"exact-task");
  assert.equal(byId.get(b.id).relation,"exact-task");
  assert.equal(byId.get(a.id).alternative,byId.get(b.id).alternative);
  assert.equal(byId.get(c.id).relation,"same-baseline");
  assert.equal(byId.get(d.id).relation,"computation-family");
  assert.equal(byId.get(d.id).sharedComputations,2);
  assert.equal(byId.get(e.id).relation,"shared-computation");
  assert.equal(byId.get(e.id).sharedComputations,1);
  assert.deepEqual(s.related({experiment:a.id,limit:2}).items,first.items.slice(0,2));
  assert.equal(s.related({experiment:a.id,limit:2,offset:2}).remaining,1);
  assert.throws(()=>s.related({baseline,experiment:a.id}),/exactly one/);
  const {ex:f}=setup(peer,p,baseline,"fn f(x:int)->int=1+2*x+x*x; fn g(x:int)->int=x+3;",goals);
  assert.equal(s.related({experiment:a.id}).total,6);
  assert.equal(s.related({experiment:a.id}).items.find(r=>r.experiment===f.id).relation,"exact-task");
  await s.verify(a.id);
  const compare=s.compare({experiment:a.id,objectives:[{name:"emitted-js-size",unit:"bytes",direction:"min"}]});
  assert.equal(compare.experiments,3);
  assert.equal(compare.total,2);
  assert.equal(compare.comparable,1);
  const merged=compare.items.find(r=>r.experiments.includes(a.id));
  assert.deepEqual(merged.experiments,[a.id,b.id].sort());
  assert.equal(merged.evidence.status,"positive");
  assert.equal(openEvolutionStore(dir).related({experiment:a.id}).total,6);
});

test("Pareto analysis separates semantic evidence from reported performance and retains uncertainty",async t=>{
  const s=openEvolutionStore(workspace(t)),pr=s.propose(p).record;
  const sources={
    a:"(x+1)*(x+1)",b:"(1+x)*(1+x)",c:"1+2*x+x*x",d:"x*(x+2)+1",
    bad:"(x+1)*(x+2)",unknown:"x*x+2*x+1+0",missing:"x*x+2*x+1+0+0",
    slow:"1+x*x+2*x"
  };
  const ids={};
  for(const [key,source] of Object.entries(sources)){
    ids[key]=s.experiment({proposal:pr.id,baseline:before,candidate:"fn f(x:int)->int="+source+";"}).record.id;
    if(key!=="unknown")await s.verify(ids[key]);
  }
  const measurement={context:"identical workload and machine",reproduction:"benchmark suite v1"};
  const metric=(name,unit,candidate)=>({name,unit,baseline:100,candidate});
  const note=(key,runtime,memory,override={})=>s.observe({proposal:pr.id,experiment:ids[key],contributor:"test-agent",
    outcome:"positive",...measurement,metrics:[metric("runtime","ms",runtime),
      ...(memory===undefined?[]:[metric("memory","MiB",memory)])],...override});
  note("a",70,90);note("b",90,70);note("c",95,95);note("d",65,80);note("d",95,110);
  note("bad",1,1);note("unknown",1,1);note("missing",50);note("slow",110,120);
  note("c",1,1,{context:"different hardware"});
  note("missing",1,1,{reproduction:"different workload"});
  const objectives=[{name:"runtime",unit:"ms",direction:"min",source:"reported"},
    {name:"memory",unit:"MiB",direction:"min",source:"reported"}];
  const result=s.compare({baseline:before,objectives,measurement});
  assert.equal(result.total,8);
  assert.equal(result.comparable,5);
  const byId=new Map(result.items.map(r=>[r.experiment,r]));
  const get=key=>byId.get(ids[key]);
  assert.equal(get("a").baselineRelation,"improves");
  assert.equal(get("b").pareto,"frontier");
  assert.equal(get("c").pareto,"dominated");
  assert.equal(get("d").pareto,"frontier");
  assert.deepEqual(get("d").metrics[0].range,[0.65,0.95]);
  assert.deepEqual(get("d").metrics[1].range,[0.8,1.1]);
  assert.equal(get("d").baselineRelation,"uncertain");
  assert.equal(get("slow").baselineRelation,"worse");
  assert.equal(get("bad").evidence.status,"negative");
  assert.equal(get("unknown").evidence.status,"unverified");
  assert.equal(get("bad").assessment,"not-semantically-established");
  assert.equal(get("missing").assessment,"incomplete-metrics");
  assert.equal(get("missing").metrics[1].status,"missing");
  assert.deepEqual(result.paretoFrontier,["a","b","d"].map(k=>get(k).alternative).sort());
  assert.throws(()=>s.compare({baseline:before,objectives}),/measurement context/);
  assert.throws(()=>s.compare({baseline:before,objectives:[objectives[0],objectives[0]],measurement}),/duplicate objective/);
  const mixed=s.compare({baseline:before,measurement,objectives:[objectives[0],
    {name:"emitted-js-size",unit:"bytes",direction:"min",source:"native",scale:"absolute"}]});
  assert.equal(mixed.comparable,6);
  const maximum=s.compare({baseline:before,measurement,objectives:[{...objectives[0],direction:"max",scale:"absolute"}]});
  assert.equal(maximum.items.find(r=>r.experiment===ids.slow).pareto,"frontier");
  assert.equal(maximum.items.find(r=>r.experiment===ids.a).pareto,"dominated");
});

test("task identity is independent of goal tree encoding, clause order and repetition",()=>{
  const program=compileNative(before);
  const lit=value=>({op:"literal",value});
  const v={op:"var",name:"after.result"};
  const a={op:"eq",args:[v,{op:"var",name:"before.result"}]};
  const b={op:"gte",args:[v,lit(0)]};
  const task=goals=>compileNativeTask(program,goals).goals;
  const original=task([{function:"f",ensures:[a,b]}]);
  const reordered=task([{function:"f",ensures:[b,a,b]}]);
  const [g]=original;
  const compact=[{function:g.function,domain:g.domain,graph:encodeNativeExpressionGraph([g.when,...g.ensures])}];
  const baseline="canonical-baseline";
  assert.equal(evolutionTaskKey(baseline,original),evolutionTaskKey(baseline,reordered));
  assert.equal(evolutionTaskKey(baseline,original),evolutionTaskKey(baseline,compact));
  // Different domain and grouped definedness are not erased.
  assert.notEqual(evolutionTaskKey(baseline,original),evolutionTaskKey(baseline,task([{function:"f",domain:"inputs",ensures:[a,b]}])));
  assert.notEqual(evolutionTaskKey(baseline,original),evolutionTaskKey(baseline,task([{function:"f",ensures:[a]},{function:"f",ensures:[b]}])));
  assert.notEqual(evolutionTaskKey(baseline,original),evolutionTaskKey("another-baseline",original));
});

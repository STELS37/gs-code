import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {analyze,impact} from "../src/graph.mjs";
import {compare,context} from "../src/change.mjs";
import {traceFlow} from "../src/change.mjs";
import {assertSnapshot,hashObject} from "../src/snapshot.mjs";
import {interfaceFindings,resolveHttpInterfaces} from "../src/interfaces.mjs";

const example=fileURLToPath(new URL("../examples/http-wallet/",import.meta.url));
const json=f=>JSON.parse(readFileSync(f,"utf8"));
const put=(f,data)=>writeFileSync(f,JSON.stringify(data,null,2)+"\n");
function fixture(fn) {
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-workspace-"));
  try {
    cpSync(example,dir,{recursive:true});
    const manifest=path.join(dir,"gs-code.json"),front=path.join(dir,"frontend/api.ts"),
      back=path.join(dir,"backend/api.py");
    return fn({dir,manifest,front,back,scan:()=>analyze(manifest)});
  } finally {rmSync(dir,{recursive:true,force:true});}
}
const find=(g,component,name)=>g.nodes.find(n=>n.component===component&&n.name===name);
const output=(g,owner)=>g.flow.ports.find(p=>p.owner===owner.id&&p.kind==="return");

test("workspace composes independent language graphs and traces server results to UI-side code",()=>fixture(({scan,manifest})=>{
  const g=scan();
  assertSnapshot(g);
  assert.equal(g.diagnostics.filter(d=>d.category==="Error").length,0);
  assert.deepEqual(g.components.map(c=>[c.id,c.producer.id]),[["backend","python"],["frontend","typescript"]]);
  assert.equal(new Set(g.nodes.map(n=>n.id)).size,g.nodes.length);
  assert.equal(g.interfaces.links.length,1);
  assert.equal(g.interfaces.links[0].status,"matched");
  assert.equal(g.interfaces.checks[0].status,"incomplete");
  const handler=find(g,"backend","get_balance"),client=find(g,"frontend","loadBalance"),view=find(g,"frontend","renderBalance");
  assert.ok(handler&&client&&view);
  const edge=g.edges.find(e=>e.kind==="http-request");
  assert.equal(edge.from,client.id);assert.equal(edge.to,handler.id);
  assert.deepEqual(edge.evidence.map(e=>e.file),["frontend/api.ts","backend/api.py"]);
  assert.ok(g.interfaces.facts.every(f=>f.responsePort&&f.component));
  const trace=traceFlow(g,output(g,find(g,"backend","balance")).id);
  assert.ok(trace.steps.some(s=>s.port.id===output(g,view).id));
  assert.ok(trace.steps.some(s=>s.edge?.kind==="opaque"&&s.edge.evidence.some(e=>e.file==="backend/api.py")));
  const backward=traceFlow(g,output(g,view).id,"backward");
  assert.ok(backward.steps.some(s=>s.port.owner===handler.id));
  assert.deepEqual(impact(g,["backend/ledger.py"]).graphAffectedFiles,
    ["backend/api.py","backend/ledger.py","frontend/api.ts","frontend/view.ts"]);
  assert.ok(context(g,"backend/api.py").potentialImpactFiles.includes("frontend/view.ts"));
  assert.equal(context(g,"frontend/api.ts").interfaces.links[0].status,"matched");
  const same=compare(g,scan());assert.equal(g.snapshotHash,scan().snapshotHash);
  assert.deepEqual(same.interfaces.findings.introduced,[]);
  assert.deepEqual(same.valueFlow.affectedFiles,[]);
  const m=json(manifest);m.components.reverse();put(manifest,m);
  assert.equal(scan().snapshotHash,g.snapshotHash);
}));

test("route removal propagates via old dependency graph and exposes a new candidate defect",()=>fixture(({back,scan})=>{
  const before=scan(),original=readFileSync(back,"utf8");
  writeFileSync(back,original.replace("/wallet/balance","/wallet/renamed"));
  const after=scan(),report=compare(before,after);
  assert.equal(after.interfaces.links[0].status,"unmatched");
  assert.ok(report.removedEdges.some(e=>e.kind==="http-request"));
  assert.ok(report.graphAffectedFiles.includes("frontend/view.ts"));
  assert.ok(report.valueFlow.affectedFiles.includes("frontend/view.ts"));
  assert.equal(report.interfaces.findings.status,"new-candidate-defects");
  assert.ok(report.interfaces.findings.introduced.some(f=>f.kind==="http-unmatched"));
  assert.ok(after.boundaries.some(b=>b.kind==="interface-unmatched"));
}));

test("response field rename and known type change produce source-linked candidate defects",()=>fixture(({back,scan})=>{
  const original=readFileSync(back,"utf8");
  const before=scan();
  writeFileSync(back,original.replace('"balance": balance()', '"balance": 70'));
  const typed=scan();
  assert.equal(typed.interfaces.checks[0].status,"compatible-candidate");
  writeFileSync(back,original.replace('"balance": balance()', '"amount": 70'));
  const renamed=scan(),delta=compare(typed,renamed);
  const check=renamed.interfaces.checks[0];
  assert.equal(check.status,"potential-mismatch");
  assert.deepEqual(check.issues.map(i=>[i.kind,i.field]),[["missing-field","balance"]]);
  assert.equal(check.issues[0].consumerEvidence.file,"frontend/api.ts");
  assert.equal(check.issues[0].providerEvidence.file,"backend/api.py");
  assert.equal(delta.interfaces.findings.status,"new-candidate-defects");
  assert.ok(delta.interfaces.modifiedFacts.length>0);
  assert.ok(delta.graphAffectedFiles.includes("frontend/view.ts"));
  assert.ok(context(renamed,"frontend/api.ts").interfaces.checks.some(c=>c.issues.length));
  writeFileSync(back,original.replace('"balance": balance()', '"balance": "70"'));
  const wrong=scan();
  assert.deepEqual(wrong.interfaces.checks[0].issues.map(i=>[i.kind,i.expectedType,i.observedType]),
    [["field-type-mismatch","number","string"]]);
  assert.equal(compare(wrong,before).interfaces.findings.resolved.some(f=>f.kind==="field-type-mismatch"),true);
}));

test("HTTP matching separates explicit service destinations, methods and ambiguous templates",()=>{
  const facts=[
    {id:"c1",role:"consume",protocol:"http",component:"client",method:"GET",address:"/items/42?q=1"},
    {id:"c2",role:"consume",protocol:"http",component:"client",method:"POST",address:"https://api.example/items/42"},
    {id:"c3",role:"consume",protocol:"http",component:"client",method:"GET",address:"https://outside.example/items/42"},
    {id:"c4",role:"consume",protocol:"http",component:"client",method:null,address:"/items/42"},
    {id:"c5",role:"consume",protocol:"http",component:"client",method:"DELETE",address:"/items/42"},
    {id:"c6",role:"consume",protocol:"http",component:"client",method:"GET",address:"/items/a%2Fb"},
    {id:"p1",role:"provide",protocol:"http",component:"one",method:"GET",address:"/items/{id}"},
    {id:"p2",role:"provide",protocol:"http",component:"one",method:"GET",address:"/items/42"},
    {id:"p3",role:"provide",protocol:"http",component:"two",method:"POST",address:"/items/{id}"},
    {id:"p4",role:"provide",protocol:"http",component:"two",method:"GET",address:"/items/42"}
  ];
  const routes=new Map([["client",{default:"one",origins:{"https://api.example":"two"}}]]);
  const r=resolveHttpInterfaces(facts,routes);
  assert.deepEqual(r.map(x=>x.status),["ambiguous","matched","unbound","unknown","unmatched","unknown"]);
  assert.deepEqual(r[0].providers,["p1","p2"]);
  assert.deepEqual(r[1].providers,["p3"]);
});

test("unbound origins and dynamically specified methods are reported rather than guessed",()=>fixture(({front,manifest,scan})=>{
  const source=readFileSync(front,"utf8");
  writeFileSync(front,source.replace('fetch("/wallet/balance")','fetch("https://api.example/wallet/balance")'));
  assert.equal(scan().interfaces.links[0].status,"unbound");
  const m=json(manifest);
  m.components.find(c=>c.id==="frontend").http={origins:{"https://api.example":"backend"}};
  put(manifest,m);
  assert.equal(scan().interfaces.links[0].status,"matched");
  writeFileSync(front,source.replace('fetch("/wallet/balance")','fetch("/wallet/balance",{method: String("GET")})'));
  const unknown=scan();assert.equal(unknown.interfaces.links[0].status,"unknown");
  assert.equal(unknown.interfaces.facts.find(f=>f.role==="consume").method,null);
  writeFileSync(front,source.replace('fetch("/wallet/balance")','localFetch("/wallet/balance")')+
    '\nfunction localFetch(address:string){return {ok:true,json:async()=>({balance:70})};}\n');
  assert.equal(scan().interfaces.facts.filter(f=>f.role==="consume").length,0);
}));

test("interface identities survive unrelated leading lines and invalid response evidence is rejected",()=>fixture(({back,front,scan})=>{
  const before=scan();
  writeFileSync(back,"# unrelated comment\n"+readFileSync(back,"utf8"));
  writeFileSync(front,"// unrelated comment\n"+readFileSync(front,"utf8"));
  const after=scan();
  assert.deepEqual(after.interfaces.facts.map(f=>f.id),before.interfaces.facts.map(f=>f.id));
  assert.deepEqual(compare(before,after).interfaces.findings.introduced,[]);
  const bad=structuredClone(after);
  bad.interfaces.facts.find(f=>f.role==="consume").responsePort="missing";
  const {snapshotHash,...body}=bad;bad.snapshotHash=hashObject(body);
  assert.throws(()=>assertSnapshot(bad),/response port/);
}));

test("workspace rejects duplicate components and unknown deployment destinations",()=>fixture(({manifest,scan})=>{
  const m=json(manifest);
  const duplicate=structuredClone(m);duplicate.components.push(duplicate.components[0]);put(manifest,duplicate);
  assert.throws(scan,/duplicate workspace component/);
  const invalid=structuredClone(m);invalid.components.find(c=>c.id==="frontend").http.default="absent";put(manifest,invalid);
  assert.throws(scan,/Unknown HTTP destination/);
}));

test("unknown and incomplete response types are never reported as proven compatibility",()=>fixture(({front,back,scan})=>{
  const original=readFileSync(back,"utf8");
  writeFileSync(back,original.replace('"balance": balance()', '"balance": 70'));
  const source=readFileSync(front,"utf8");
  writeFileSync(front,source.replace("{ balance: number }","{ balance: number; label?: string }"));
  assert.equal(scan().interfaces.checks[0].status,"compatible-candidate");
  writeFileSync(back,original.replace('app.get("/wallet/balance")','app.get("/wallet/balance", response_model=dict)'));
  const g=scan();
  assert.equal(g.interfaces.checks[0].status,"incomplete");
  assert.ok(interfaceFindings(g.interfaces).some(f=>f.kind==="http-response-incomplete"));
}));

test("Python HTTP observations respect constructor aliases and possible app rebinding",()=>fixture(({back,scan})=>{
  const original=readFileSync(back,"utf8");
  writeFileSync(back,original.replace("from fastapi import FastAPI","import fastapi as framework").replace("FastAPI()","framework.FastAPI()"));
  assert.equal(scan().interfaces.links[0].status,"matched");
  writeFileSync(back,original.replace("app = FastAPI()","app = FastAPI()\nif True:\n    app = object()"));
  const rebound=scan();
  assert.equal(rebound.interfaces.facts.filter(f=>f.role==="provide").length,0);
  assert.equal(rebound.interfaces.links[0].status,"unmatched");
  writeFileSync(back,original.replace("from fastapi import FastAPI","from fastapi import FastAPI as Application").replace("FastAPI()","Application()"));
  assert.equal(scan().interfaces.links[0].status,"matched");
}));

test("route matching distinguishes unsupported coverage from a missing observed route",()=>{
  const facts=[
    {id:"c",role:"consume",protocol:"http",component:"client",method:"GET",address:"/%E8%B4%A6%E6%88%B7"},
    {id:"p",role:"provide",protocol:"http",component:"server",method:"GET",address:"/账户"}
  ];
  const routes=new Map([["client",{default:"server"}]]);
  assert.equal(resolveHttpInterfaces(facts,routes,[])[0].status,"unknown");
  const coverage=[{component:"server",protocol:"http",role:"provide",status:"partial"}];
  assert.equal(resolveHttpInterfaces(facts,routes,coverage)[0].status,"matched");
  assert.equal(resolveHttpInterfaces(facts.slice(0,1),routes,coverage)[0].status,"unmatched");
});

test("client extraction ignores shadowed platform names and preserves fetch method semantics",()=>fixture(({front,scan})=>{
  writeFileSync(front,'export async function loadBalance(){ const fetch=async (_:string)=>({balance:70}); return (await fetch("/wallet/balance")).balance; }\n');
  assert.equal(scan().interfaces.facts.filter(f=>f.role==="consume").length,0);
  writeFileSync(front,'export async function loadBalance(){ const headers={};const response=await fetch("/wallet/balance",{headers,method:"get"}); return (await response.json() as {balance:number}).balance; }\n');
  assert.equal(scan().interfaces.links[0].status,"matched");
  writeFileSync(front,'export async function loadBalance(){ const response=await fetch("/wallet/balance",{method:"TRACE"}); return (await response.json() as {balance:number}).balance; }\n');
  assert.equal(scan().interfaces.links[0].status,"unknown");
}));

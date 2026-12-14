import test from "node:test";
import assert from "node:assert/strict";
import {prioritizeTests} from "../src/verification-priority.mjs";

const graph=(hash,nodes)=>({snapshotHash:hash,nodes,inputs:[...new Set(nodes.map(n=>n.file))].map(file=>({kind:"source",file}))});
const node=(id,file,name,ordinal=0)=>({id,file,name,ordinal,category:"function"});
const a=node("a","app.py","changed"),b=node("b","app.py","sibling"),c=node("c","other.ts","independent"),
  d=node("d","deleted.py","old"),e=node("e","app.py","duplicate"),f=node("f","app.py","duplicate",1);
const before=graph("old",[a,b,c,d,e,f]),after=graph("new",[a,b,c,e,f]);
const delta={before:"old",after:"new",declarationImpact:{before:[{id:"a"},{id:"d"}],after:[{id:"a"}]},
  changedFiles:["app.py","deleted.py"],graphAffectedFiles:[],valueFlow:{affectedFiles:[]},
  verificationScope:"full-project",reasons:["unresolved or external runtime boundaries"]};
const target=(file,name)=>({file,...(name===undefined?{}:{name})});
const row=(id,...targets)=>({id,targets});
const catalog=(...tests)=>({schema:"gs-code/test-catalog-v1",tests});
test("test prioritization preserves every candidate and prioritizes removed or changed declarations",()=>{
  const input=catalog(row("other",target("other.ts","independent")),row("sibling",target("app.py","sibling")),
    row("file",target("app.py")),row("changed",target("app.py","changed")),row("deleted",target("deleted.py","old")),
    row("ambiguous",target("app.py","duplicate")),row("unbound"),row("missing",target("absent.py")));
  const plan=prioritizeTests(before,after,delta,input);
  assert.deepEqual(plan.items.map(x=>x.id),["changed","deleted","ambiguous","missing","unbound","file","sibling","other"]);
  assert.deepEqual(plan.counts,{direct:2,unresolved:3,"file-impact":2,remaining:1});
  assert.ok(plan.items.find(x=>x.id==="deleted").reasons.includes("candidate-target-unresolved"));
  assert.equal(plan.verificationScope,"full-project");
  assert.equal(plan.items.length,input.tests.length);
  assert.deepEqual(plan.removed,[]);
  assert.deepEqual(prioritizeTests(before,after,delta,input),plan);
});
test("test catalog changes, ordinals, and flow-only file effects are handled explicitly",()=>{
  const old=catalog(row("removed"),row("moved",target("app.py","changed")),row("exact",{file:"app.py",name:"duplicate",ordinal:1}));
  const now=catalog(row("added",target("other.ts")),row("moved",target("other.ts","independent")),row("exact",{file:"app.py",name:"duplicate",ordinal:1}));
  const p=prioritizeTests(before,after,{...delta,valueFlow:{affectedFiles:["other.ts"]}},now,old);
  assert.deepEqual(p.removed,["removed"]);
  assert.deepEqual(p.items.map(x=>[x.id,x.priority]),[["added","direct"],["moved","direct"],["exact","file-impact"]]);
  assert.ok(p.items[0].reasons.includes("new-test"));
  assert.ok(p.items[1].reasons.includes("test-targets-changed"));
  const flow=prioritizeTests(before,after,{...delta,valueFlow:{affectedFiles:["other.ts"]}},catalog(row("flow",target("other.ts"))));
  assert.equal(flow.items[0].priority,"file-impact");
});
test("invalid test catalogs and mismatched snapshot pairs fail explicitly",()=>{
  for(const input of [catalog(row("same"),row("same")),catalog(row("bad",{file:"app.py",ordinal:2})),
    catalog(row("bad",target("app.py"),target("app.py"))),catalog(row("",target("app.py")))])
    assert.throws(()=>prioritizeTests(before,after,delta,input));
  assert.throws(()=>prioritizeTests(before,after,{...delta,after:"different"},catalog()));
});

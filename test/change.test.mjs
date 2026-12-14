import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync,unlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {analyze} from "../src/graph.mjs";
import {compare,context} from "../src/change.mjs";

function fixture(fn) {
  const dir=mkdtempSync(path.join(tmpdir(),"gs-code-delta-"));
  const put=(file,text)=>writeFileSync(path.join(dir,file),text);
  const config=opts=>put("tsconfig.json",JSON.stringify({compilerOptions:{target:"ES2022",module:"ESNext",moduleResolution:"Bundler",strict:true,types:[],skipLibCheck:true,...opts},include:["*.ts"]}));
  config({});
  try {return fn({put,config,del:f=>unlinkSync(path.join(dir,f)),scan:()=>analyze(path.join(dir,"tsconfig.json"))});}
  finally {rmSync(dir,{recursive:true,force:true});}
}
const fn=(g,name)=>g.nodes.find(n=>n.name===name);
test("lexical IDs survive leading lines and unrelated declarations; positions remain accurate",()=>fixture(({put,scan})=>{
  put("a.ts","export function alpha(x:number){return x+1;}\nexport function beta(){return alpha(2);}");
  const a=scan();
  put("a.ts","// inserted\nexport const other=42;\nexport function alpha(x:number){return x+1;}\nexport function beta(){return alpha(2);}");
  const b=scan();
  assert.equal(fn(a,"alpha").id,fn(b,"alpha").id);
  assert.equal(fn(a,"beta").id,fn(b,"beta").id);
  assert.equal(fn(b,"alpha").line,3);
  assert.equal(fn(a,"alpha").contentHash,fn(b,"alpha").contentHash);
  const d=compare(a,b);
  assert.ok(d.addedNodes.some(n=>n.name==="other"));
  assert.ok(!d.modifiedNodes.some(n=>n.after.name==="alpha"));
}));
test("unchanged snapshot has no changed inputs or graph candidates",()=>fixture(({put,scan})=>{
  put("a.ts","export const n=1;");
  const a=scan(),b=scan(),d=compare(a,b);
  assert.equal(a.snapshotHash,b.snapshotHash);
  assert.deepEqual(d.changedInputs,[]);
  assert.deepEqual(d.graphAffectedFiles,[]);
  assert.equal(d.verificationStatus,"not-run");
}));
test("body change reaches transitive consumers but not independent files",()=>fixture(({put,scan})=>{
  put("a.ts","export function base(x:number){return x+1;}");
  put("b.ts",'import {base} from "./a"; export function middle(){return base(2);}');
  put("c.ts",'import {middle} from "./b"; export function top(){return middle();}');
  put("d.ts","export const unrelated=1;");
  const a=scan();
  put("a.ts","export function base(x:number){return x+2;}");
  const b=scan(),d=compare(a,b);
  assert.deepEqual(d.graphAffectedFiles,["a.ts","b.ts","c.ts"]);
  assert.deepEqual(d.verificationFiles,["a.ts","b.ts","c.ts"]);
  assert.ok(d.modifiedNodes.some(n=>n.after.name==="base"));
  assert.notEqual(a.snapshotHash,b.snapshotHash);
}));
test("removed file and removed edge retain old dependent even when new source disconnects it",()=>fixture(({put,del,scan})=>{
  put("a.ts","export const value=1;");
  put("b.ts",'import {value} from "./a"; export const mid=value;');
  put("c.ts",'import {mid} from "./b"; export const top=mid;');
  put("d.ts","export const unrelated=1;");
  const a=scan();
  del("a.ts");put("b.ts","export const mid=1;");
  const b=scan(),d=compare(a,b);
  assert.deepEqual(d.removedFiles,["a.ts"]);
  assert.ok(d.removedEdges.some(e=>e.kind==="imports"&&e.to==="file:a.ts"));
  assert.deepEqual(d.graphAffectedFiles,["a.ts","b.ts","c.ts"]);
  assert.deepEqual(d.verificationFiles,["b.ts","c.ts"]);
}));
test("renamed and overloaded declarations are distinct, not silently merged",()=>fixture(({put,scan})=>{
  put("a.ts","export function f(x:string):string;\nexport function f(x:number):number;\nexport function f(x:string|number){return x;}");
  const a=scan();
  const overloads=a.nodes.filter(n=>n.name==="f");
  assert.equal(overloads.length,3);
  assert.equal(new Set(overloads.map(n=>n.id)).size,3);
  put("a.ts","export function renamed(x:number){return x;}");
  const d=compare(a,scan());
  assert.equal(d.removedNodes.filter(n=>n.name==="f").length,3);
  assert.ok(d.addedNodes.some(n=>n.name==="renamed"));
}));
test("compiler options and external declaration changes invalidate verification scope",()=>fixture(({put,config,scan})=>{
  put("a.ts","export const n=1;");put("b.ts","export const x=2;");
  const a=scan();config({strict:false});
  const d=compare(a,scan());
  assert.ok(d.reasons.includes("compiler configuration changed"));
  assert.deepEqual(d.verificationFiles,["a.ts","b.ts"]);
  put("ambient.d.ts","declare const globalX: number;");
  const b=scan();
  put("ambient.d.ts","declare const globalX: string;");
  const e=compare(b,scan());
  assert.ok(e.reasons.includes("external compiler input changed"));
}));
test("context shows actual call chains, source evidence and transitive consumers",()=>fixture(({put,scan})=>{
  put("a.ts","export function debit(x:number){return x-1;}");
  put("b.ts",'import {debit} from "./a";\nexport function transfer(){return debit(3);}');
  put("c.ts",'import {transfer} from "./b";\nexport function preview(){return transfer();}');
  const g=scan(),c=context(g,"b.ts",2,20);
  assert.equal(c.focus[0].name,"transfer");
  assert.ok(c.dependencies.some(r=>r.node.name==="debit"&&r.edge.evidence.length));
  assert.ok(c.dependents.some(r=>r.node.name==="preview"));
  assert.throws(()=>context(g,"missing.ts"),/absent/);
}));
test("direct writes and indirect state mutations are recorded with evidence",()=>fixture(({put,scan})=>{
  put("a.ts","export let balance=0;\nexport function debit(){balance-=1;}\nexport function read(){return balance;}\nexport function mutate(x:{n:number}){x.n++;}");
  const g=scan(),debit=fn(g,"debit").id,balance=fn(g,"balance").id;
  assert.ok(g.edges.some(e=>e.kind==="writes"&&e.from===debit&&e.to===balance&&e.evidence.length));
  assert.ok(g.effects.some(e=>e.kind==="write"&&e.owner===debit));
  assert.ok(g.boundaries.some(e=>e.kind==="state"));
  assert.equal(compare(g,g).verificationScope,"full-project");
}));
test("uncertainty from a removed dynamic dispatch survives comparison",()=>fixture(({put,scan})=>{
  put("a.ts","export function f(x:{go():number}){return x.go();}");
  put("b.ts","export const other=1;");
  const a=scan();put("a.ts","export function f(){return 1;}");
  const b=scan(),d=compare(a,b);
  assert.equal(d.verificationScope,"full-project");
  assert.deepEqual(d.verificationFiles,["a.ts","b.ts"]);
}));

test("state writes propagate through calls to readers of a different module",()=>fixture(({put,scan})=>{
  put("state.ts","export const state={balance:0};");
  put("writer.ts",'import {state} from "./state"; export function update(){state.balance+=1;}');
  put("entry.ts",'import {update} from "./writer"; export function entry(){update();}');
  put("reader.ts",'import {state} from "./state"; export function read(){return state.balance;}');
  put("other.ts","export const unrelated=1;");
  const a=scan();
  put("entry.ts",'import {update} from "./writer"; export function entry(){update();update();}');
  const b=scan(),d=compare(a,b);
  assert.ok(b.edges.some(e=>e.kind==="writes"&&b.nodes.find(n=>n.id===e.to)?.name==="balance"));
  assert.ok(d.graphAffectedFiles.includes("reader.ts"));
  assert.ok(!d.graphAffectedFiles.includes("other.ts"));
  assert.ok(context(b,"entry.ts").potentialImpactFiles.includes("reader.ts"));
}));


test("declaration witnesses distinguish changed functions from unrelated siblings and retain transitive causes",()=>fixture(({put,scan})=>{
  put("a.ts","export function base(x:number){return x+1;} export function unrelated(){return 99;}");
  put("b.ts",'import {base} from "./a"; export function middle(){return base(2);} export function sibling(){return 88;}');
  put("c.ts",'import {middle} from "./b"; export function top(){return middle();}');
  const a=scan();
  put("a.ts","export function base(x:number){return x+2;} export function unrelated(){return 99;}");
  const b=scan(),d=compare(a,b),items=d.declarationImpact.after;
  const byName=name=>items.find(x=>x.node.name===name);
  assert.equal(byName("base").reason,"direct");
  assert.ok(byName("base").changes.includes("modified-declaration"));
  assert.equal(byName("middle").root,byName("base").id);
  assert.equal(byName("top").root,byName("base").id);
  assert.equal(byName("top").via,byName("middle").id);
  assert.ok(byName("top").chain[0].evidence);
  assert.equal(byName("unrelated"),undefined);
  assert.equal(byName("sibling"),undefined);
  assert.deepEqual(d.verificationFiles,["a.ts","b.ts","c.ts"]);
  assert.deepEqual(d.declarationImpact.sourceChangedFiles,["a.ts"]);
  const same=compare(b,b);
  assert.deepEqual(same.declarationImpact.after,[]);
}));

test("removed dependencies have old-version witnesses; source-only changes retain coarse verification",()=>fixture(({put,scan})=>{
  put("a.ts","export function base(){return 1;} export function spare(){return 2;}");
  put("b.ts",'import {base} from "./a"; export function use(){return base();}');
  const a=scan();
  put("a.ts","export function spare(){return 2;}");
  put("b.ts","export function use(){return 1;}");
  const b=scan(),d=compare(a,b);
  assert.ok(d.declarationImpact.before.some(x=>x.node.name==="base"&&x.changes.includes("removed-declaration")));
  assert.ok(!d.declarationImpact.after.some(x=>x.node.name==="base"));
  put("a.ts","// comment only\nexport function spare(){return 2;}");
  const comment=compare(b,scan());
  assert.deepEqual(comment.declarationImpact.after,[]);
  assert.deepEqual(comment.declarationImpact.sourceChangedFiles,["a.ts"]);
  assert.ok(comment.verificationFiles.includes("a.ts"));
}));

test("declaration impact carries a state-write witness through an unchanged callee",()=>fixture(({put,scan})=>{
  put("a.ts","export let balance=0; export function write(){balance++;} export function entry(){write();} export function read(){return balance;} export function spare(){return 1;}");
  const a=scan();
  put("a.ts","export let balance=0; export function write(){balance++;} export function entry(){write();write();} export function read(){return balance;} export function spare(){return 1;}");
  const d=compare(a,scan()),items=d.declarationImpact.after;
  const state=items.find(x=>x.node.name==="balance");
  assert.equal(state.reason,"state-write");
  assert.deepEqual(state.chain.map(x=>x.kind),["calls","writes"]);
  assert.ok(items.some(x=>x.node.name==="read"&&x.root===state.root));
  assert.ok(!items.some(x=>x.node.name==="spare"));
}));
